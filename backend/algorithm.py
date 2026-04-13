from __future__ import annotations

from dataclasses import dataclass
from typing import List, Optional, Sequence, Tuple

import numpy as np

Position = Tuple[int, int]


@dataclass
class OptimizationResult:
    optimal_position: Position
    coverage_score: float
    heatmap: List[List[float]]
    iterations: int
    path: List[Position]
    initial_coverage_score: float
    initial_heatmap: List[List[float]]


class WiFiOptimizer:
    """Hill-climbing optimizer for indoor WiFi router placement on a 2D grid."""

    def __init__(self, grid: Sequence[Sequence[int]], signal_decay: float = 1.0, wall_penalty: float = 0.25, threshold: float = 0.15):
        self.grid = np.array(grid, dtype=np.int8)
        if self.grid.ndim != 2:
            raise ValueError("Grid must be a 2D array.")

        if self.grid.size == 0:
            raise ValueError("Grid cannot be empty.")

        self.rows, self.cols = self.grid.shape
        self.signal_decay = signal_decay
        self.wall_penalty = wall_penalty
        self.threshold = threshold

        if not (0.0 <= self.wall_penalty <= 1.0):
            raise ValueError("wall_penalty must be between 0 and 1.")

    def in_bounds(self, pos: Position) -> bool:
        r, c = pos
        return 0 <= r < self.rows and 0 <= c < self.cols

    def is_open_cell(self, pos: Position) -> bool:
        r, c = pos
        return self.grid[r, c] == 0

    def neighbors(self, pos: Position) -> List[Position]:
        r, c = pos
        candidate_positions = [(r - 1, c), (r + 1, c), (r, c - 1), (r, c + 1)]
        return [p for p in candidate_positions if self.in_bounds(p) and self.is_open_cell(p)]

    def count_wall_hits_on_line(self, router: Position, cell: Position, samples_per_unit: int = 2) -> int:
        """
        Approximate line-of-sight wall crossings by sampling points on the segment
        between router and target cell.
        """
        r0, c0 = router
        r1, c1 = cell
        dr = r1 - r0
        dc = c1 - c0
        steps = int(max(abs(dr), abs(dc)) * samples_per_unit)

        if steps <= 1:
            return 0

        t_values = np.linspace(0.0, 1.0, steps + 1)[1:-1]
        rr = np.rint(r0 + dr * t_values).astype(int)
        cc = np.rint(c0 + dc * t_values).astype(int)

        rr = np.clip(rr, 0, self.rows - 1)
        cc = np.clip(cc, 0, self.cols - 1)

        sampled = self.grid[rr, cc]
        return int(np.sum(sampled == 1))

    def compute_signal_heatmap(self, router_pos: Position) -> np.ndarray:
        if not self.in_bounds(router_pos):
            raise ValueError("Router position is out of bounds.")

        if not self.is_open_cell(router_pos):
            raise ValueError("Router must be placed on an empty cell.")

        rr, cc = np.indices((self.rows, self.cols))
        dist = np.sqrt((rr - router_pos[0]) ** 2 + (cc - router_pos[1]) ** 2)

        # Base decay: stronger near router, weaker farther away.
        heatmap = 1.0 / (1.0 + self.signal_decay * dist)

        # Walls are not considered covered cells.
        heatmap[self.grid == 1] = 0.0

        # Penalize cells with obstacles in line of sight.
        open_cells = np.argwhere(self.grid == 0)
        for r, c in open_cells:
            if (r, c) == router_pos:
                continue
            wall_hits = self.count_wall_hits_on_line(router_pos, (r, c))
            if wall_hits > 0:
                heatmap[r, c] *= self.wall_penalty**wall_hits

        return heatmap

    def coverage_score(self, heatmap: np.ndarray) -> float:
        open_mask = self.grid == 0
        open_count = int(np.sum(open_mask))
        if open_count == 0:
            return 0.0

        covered = np.sum((heatmap >= self.threshold) & open_mask)
        return float(covered / open_count)

    def total_signal_score(self, heatmap: np.ndarray) -> float:
        open_mask = self.grid == 0
        open_count = int(np.sum(open_mask))
        if open_count == 0:
            return 0.0
        return float(np.sum(heatmap[open_mask]) / open_count)

    def evaluate_position(self, pos: Position) -> Tuple[float, float, np.ndarray]:
        heatmap = self.compute_signal_heatmap(pos)
        coverage = self.coverage_score(heatmap)
        total_signal = self.total_signal_score(heatmap)
        return coverage, total_signal, heatmap

    def hill_climb(
        self,
        initial_pos: Position,
        max_steps: int = 250,
        max_sideways_moves: int = 20,
    ) -> Tuple[Position, float, np.ndarray, List[Position], int]:
        if not self.in_bounds(initial_pos):
            raise ValueError("Initial position is out of bounds.")

        if not self.is_open_cell(initial_pos):
            raise ValueError("Initial position must be an empty cell.")

        current = initial_pos
        current_score, current_total_signal, current_heatmap = self.evaluate_position(current)
        path = [current]
        iterations = 0
        sideways_moves_used = 0
        eps = 1e-12

        while iterations < max_steps:
            iterations += 1
            neighbor_positions = self.neighbors(current)
            if not neighbor_positions:
                break

            best_neighbor = current
            best_score = current_score
            best_total_signal = current_total_signal
            best_heatmap = current_heatmap
            sideways_candidates: List[Tuple[Position, float, np.ndarray]] = []

            for neighbor in neighbor_positions:
                candidate_score, candidate_total_signal, candidate_heatmap = self.evaluate_position(neighbor)

                is_better_coverage = candidate_score > best_score + eps
                same_coverage_better_signal = abs(candidate_score - best_score) <= eps and candidate_total_signal > best_total_signal + eps
                is_sideways = abs(candidate_score - best_score) <= eps and abs(candidate_total_signal - best_total_signal) <= eps

                if is_better_coverage or same_coverage_better_signal:
                    best_neighbor = neighbor
                    best_score = candidate_score
                    best_total_signal = candidate_total_signal
                    best_heatmap = candidate_heatmap
                elif is_sideways:
                    sideways_candidates.append((neighbor, candidate_total_signal, candidate_heatmap))

            if best_neighbor != current:
                current = best_neighbor
                current_score = best_score
                current_total_signal = best_total_signal
                current_heatmap = best_heatmap
                path.append(current)
                sideways_moves_used = 0
                continue

            if sideways_candidates and sideways_moves_used < max_sideways_moves:
                sideways_neighbor, sideways_signal, sideways_heatmap = max(sideways_candidates, key=lambda item: item[1])
                current = sideways_neighbor
                current_total_signal = sideways_signal
                current_heatmap = sideways_heatmap
                path.append(current)
                sideways_moves_used += 1
                continue

            if best_neighbor == current:
                break

        return current, current_score, current_heatmap, path, iterations

    def random_restart_hill_climb(
        self,
        initial_pos: Position,
        restarts: int = 0,
        max_steps: int = 250,
        max_sideways_moves: int = 20,
        seed: Optional[int] = None,
    ) -> OptimizationResult:
        initial_score, _, initial_heatmap = self.evaluate_position(initial_pos)

        best_pos, best_score, best_heatmap, best_path, best_iterations = self.hill_climb(
            initial_pos,
            max_steps=max_steps,
            max_sideways_moves=max_sideways_moves,
        )

        total_iterations = best_iterations

        if restarts > 0:
            rng = np.random.default_rng(seed)
            open_cells = np.argwhere(self.grid == 0)

            for _ in range(restarts):
                idx = int(rng.integers(0, len(open_cells)))
                start_r, start_c = open_cells[idx]
                candidate_start = (int(start_r), int(start_c))

                pos, score, heatmap, path, iterations = self.hill_climb(
                    candidate_start,
                    max_steps=max_steps,
                    max_sideways_moves=max_sideways_moves,
                )
                total_iterations += iterations

                if score > best_score:
                    best_pos, best_score, best_heatmap, best_path = pos, score, heatmap, path

        return OptimizationResult(
            optimal_position=best_pos,
            coverage_score=best_score,
            heatmap=best_heatmap.tolist(),
            iterations=total_iterations,
            path=best_path,
            initial_coverage_score=initial_score,
            initial_heatmap=initial_heatmap.tolist(),
        )

from __future__ import annotations

from typing import List, Tuple, Optional

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, field_validator

from algorithm import WiFiOptimizer


class OptimizeRequest(BaseModel):
    grid: List[List[int]]
    initial_position: Tuple[int, int]
    signal_decay: float = Field(default=1.0, gt=0)
    wall_penalty: float = Field(default=0.25, ge=0, le=1)
    threshold: float = Field(default=0.15, ge=0)
    restarts: int = Field(default=0, ge=0, le=100)
    max_steps: int = Field(default=250, ge=1, le=5000)
    max_sideways_moves: int = Field(default=20, ge=0, le=1000)
    seed: Optional[int] = None

    @field_validator("grid")
    @classmethod
    def validate_grid(cls, grid: List[List[int]]) -> List[List[int]]:
        if not grid or not grid[0]:
            raise ValueError("Grid cannot be empty.")

        row_len = len(grid[0])
        for row in grid:
            if len(row) != row_len:
                raise ValueError("All grid rows must have the same length.")
            for value in row:
                if value not in (0, 1):
                    raise ValueError("Grid values must be 0 (empty) or 1 (wall).")

        return grid


class OptimizeResponse(BaseModel):
    optimal_position: Tuple[int, int]
    coverage_score: float
    heatmap: List[List[float]]
    iterations: int
    path: List[Tuple[int, int]]
    initial_coverage_score: float
    initial_heatmap: List[List[float]]


app = FastAPI(title="WiFi Router Optimization System", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health_check() -> dict:
    return {"status": "ok"}


@app.post("/optimize", response_model=OptimizeResponse)
def optimize_router_placement(payload: OptimizeRequest) -> OptimizeResponse:
    try:
        optimizer = WiFiOptimizer(
            grid=payload.grid,
            signal_decay=payload.signal_decay,
            wall_penalty=payload.wall_penalty,
            threshold=payload.threshold,
        )

        result = optimizer.random_restart_hill_climb(
            initial_pos=payload.initial_position,
            restarts=payload.restarts,
            max_steps=payload.max_steps,
            max_sideways_moves=payload.max_sideways_moves,
            seed=payload.seed,
        )

        return OptimizeResponse(
            optimal_position=result.optimal_position,
            coverage_score=result.coverage_score,
            heatmap=result.heatmap,
            iterations=result.iterations,
            path=result.path,
            initial_coverage_score=result.initial_coverage_score,
            initial_heatmap=result.initial_heatmap,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

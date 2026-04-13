import React, { useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";
import Grid from "./components/Grid";
import Heatmap from "./components/Heatmap";

const API_BASE = "http://127.0.0.1:8001";

function createGrid(rows, cols) {
  return Array.from({ length: rows }, () => Array.from({ length: cols }, () => 0));
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function findFirstOpenCell(grid) {
  for (let r = 0; r < grid.length; r += 1) {
    for (let c = 0; c < grid[r].length; c += 1) {
      if (grid[r][c] === 0) {
        return [r, c];
      }
    }
  }
  return null;
}

function App() {
  const [rows, setRows] = useState(10);
  const [cols, setCols] = useState(10);
  const [grid, setGrid] = useState(createGrid(10, 10));
  const [routerPosition, setRouterPosition] = useState([0, 0]);

  const [signalDecay, setSignalDecay] = useState(1.0);
  const [wallPenalty, setWallPenalty] = useState(0.25);
  const [threshold, setThreshold] = useState(0.15);
  const [restarts, setRestarts] = useState(5);
  const [maxSteps, setMaxSteps] = useState(250);
  const [maxSidewaysMoves, setMaxSidewaysMoves] = useState(20);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [pathStep, setPathStep] = useState(null);
  const animationIntervalRef = useRef(null);

  const animatedRouterPosition = useMemo(() => {
    if (!result || pathStep === null) {
      return result?.optimal_position || routerPosition;
    }

    const idx = clamp(pathStep, 0, result.path.length - 1);
    return result.path[idx];
  }, [result, pathStep, routerPosition]);

  const pathUntilStep = useMemo(() => {
    if (!result || pathStep === null) return null;
    const idx = clamp(pathStep, 0, result.path.length - 1);
    return result.path.slice(0, idx + 1);
  }, [result, pathStep]);

  const toggleWall = (r, c) => {
    setGrid((prevGrid) => {
      const next = prevGrid.map((row) => [...row]);
      next[r][c] = next[r][c] === 1 ? 0 : 1;

      if (routerPosition[0] === r && routerPosition[1] === c && next[r][c] === 1) {
        const fallbackRouterPos = findFirstOpenCell(next);
        if (fallbackRouterPos) {
          setRouterPosition(fallbackRouterPos);
        }
      }

      return next;
    });
  };

  const setRouter = (r, c) => {
    if (grid[r][c] === 1) return;
    setRouterPosition([r, c]);
  };

  const resizeGrid = () => {
    const safeRows = clamp(Number(rows) || 10, 3, 40);
    const safeCols = clamp(Number(cols) || 10, 3, 40);
    const newGrid = createGrid(safeRows, safeCols);
    setGrid(newGrid);
    setRows(safeRows);
    setCols(safeCols);
    setRouterPosition([0, 0]);
    setResult(null);
    setPathStep(null);
  };

  const randomWalls = () => {
    setGrid((prevGrid) => {
      const next = prevGrid.map((row) => [...row]);
      for (let r = 0; r < next.length; r += 1) {
        for (let c = 0; c < next[0].length; c += 1) {
          if (r === routerPosition[0] && c === routerPosition[1]) {
            next[r][c] = 0;
            continue;
          }
          next[r][c] = Math.random() < 0.2 ? 1 : 0;
        }
      }
      return next;
    });
  };

  const clearWalls = () => {
    setGrid((prevGrid) => prevGrid.map((row) => row.map(() => 0)));
  };

  const optimize = async () => {
    setError("");
    setLoading(true);

    try {
      if (!routerPosition || grid[routerPosition[0]]?.[routerPosition[1]] !== 0) {
        throw new Error("Router must be on an empty cell before optimization.");
      }

      const payload = {
        grid,
        initial_position: routerPosition,
        signal_decay: Number(signalDecay),
        wall_penalty: Number(wallPenalty),
        threshold: Number(threshold),
        restarts: Number(restarts),
        max_steps: Number(maxSteps),
        max_sideways_moves: Number(maxSidewaysMoves),
      };

      const response = await axios.post(`${API_BASE}/optimize`, payload);
      setResult(response.data);
      setPathStep(response.data.path.length - 1);
    } catch (err) {
      if (err.response?.data?.detail) {
        setError(err.response.data.detail);
      } else {
        setError("Failed to optimize. Ensure backend is running on port 8000.");
      }
      setResult(null);
      setPathStep(null);
    } finally {
      setLoading(false);
    }
  };

  const animatePath = () => {
    if (!result || !result.path || result.path.length < 2) return;
    if (animationIntervalRef.current) {
      clearInterval(animationIntervalRef.current);
      animationIntervalRef.current = null;
    }

    let step = 0;
    setPathStep(0);

    animationIntervalRef.current = setInterval(() => {
      step += 1;
      if (step >= result.path.length) {
        clearInterval(animationIntervalRef.current);
        animationIntervalRef.current = null;
        setPathStep(result.path.length - 1);
        return;
      }
      setPathStep(step);
    }, 500);
  };

  useEffect(() => {
    return () => {
      if (animationIntervalRef.current) {
        clearInterval(animationIntervalRef.current);
        animationIntervalRef.current = null;
      }
    };
  }, []);

  return (
    <div className="app">
      <header className="hero">
        <h1>WiFi Router Optimization System</h1>
      </header>

      <div className="panel controls">
        <div className="control-group">
          <label>Rows</label>
          <input type="number" min="3" max="40" value={rows} onChange={(e) => setRows(Number(e.target.value))} />
        </div>
        <div className="control-group">
          <label>Cols</label>
          <input type="number" min="3" max="40" value={cols} onChange={(e) => setCols(Number(e.target.value))} />
        </div>
        <button onClick={resizeGrid}>Resize Grid</button>
        <button onClick={randomWalls}>Random Walls</button>
        <button onClick={clearWalls}>Clear Walls</button>
      </div>

      <Grid grid={grid} routerPosition={routerPosition} onToggleWall={toggleWall} onSetRouter={setRouter} />
      <p className="tip grid-tip">Left-click cells to toggle walls. Right-click an empty cell to place the router.</p>

      <div className="panel params">
        <div className="control-group">
          <label>Signal Decay</label>
          <input type="number" step="0.1" min="0.1" value={signalDecay} onChange={(e) => setSignalDecay(Number(e.target.value))} />
        </div>
        <div className="control-group">
          <label>Wall Penalty (0-1)</label>
          <input type="number" step="0.05" min="0" max="1" value={wallPenalty} onChange={(e) => setWallPenalty(Number(e.target.value))} />
        </div>
        <div className="control-group">
          <label>Coverage Threshold</label>
          <input type="number" step="0.01" min="0" max="1" value={threshold} onChange={(e) => setThreshold(Number(e.target.value))} />
        </div>
        <div className="control-group">
          <label>Random Restarts</label>
          <input type="number" min="0" max="100" value={restarts} onChange={(e) => setRestarts(Number(e.target.value))} />
        </div>
        <div className="control-group">
          <label>Max Steps</label>
          <input type="number" min="1" max="5000" value={maxSteps} onChange={(e) => setMaxSteps(Number(e.target.value))} />
        </div>
        <div className="control-group">
          <label>Max Sideways Moves</label>
          <input
            type="number"
            min="0"
            max="1000"
            value={maxSidewaysMoves}
            onChange={(e) => setMaxSidewaysMoves(Number(e.target.value))}
          />
        </div>
        <button className="primary" onClick={optimize} disabled={loading}>
          {loading ? "Optimizing..." : "Optimize Placement"}
        </button>
        <button className="accent-outline" onClick={animatePath} disabled={!result || loading}>
          Animate Path
        </button>
      </div>
      <div className="panel glossary">
        <p>
          <strong>Signal Decay:</strong> Higher value means signal gets weak faster as distance increases.
        </p>
        <p>
          <strong>Wall Penalty (0-1):</strong> Multiplier applied when walls block signal; closer to 0 blocks more, closer to 1 blocks less.
        </p>
        <p>
          <strong>Coverage Threshold:</strong> Minimum signal needed for a cell to count as covered; below this is a dead zone.
        </p>
        <p>
          <strong>Random Restarts:</strong> Extra hill-climbing runs from random start points to avoid bad local optima.
        </p>
        <p>
          <strong>Max Steps:</strong> Maximum number of moves allowed in a single hill-climbing run.
        </p>
        <p>
          <strong>Max Sideways Moves:</strong> Allowed plateau moves when score does not improve, to explore flat regions.
        </p>
        <p>
          <strong>Animate Path:</strong> Plays the selected hill-climbing path step-by-step on the heatmap.
        </p>
      </div>

      {error ? <p className="error">{error}</p> : null}

      {result ? (
        <div className="results">
          <div className="metrics">
            <div>
              <strong>Initial Position</strong>
              <div className="metric-value">[{routerPosition[0]}, {routerPosition[1]}]</div>
            </div>
            <div>
              <strong>Optimal Position</strong>
              <div className="metric-value">[{result.optimal_position[0]}, {result.optimal_position[1]}]</div>
            </div>
            <div>
              <strong>Initial Coverage</strong>
              <div className="metric-value">{(result.initial_coverage_score * 100).toFixed(2)}%</div>
            </div>
            <div>
              <strong>Final Coverage</strong>
              <div className="metric-value">{(result.coverage_score * 100).toFixed(2)}%</div>
            </div>
            <div>
              <strong>Total Iterations</strong>
              <div className="metric-value">{result.iterations}</div>
            </div>
            <div>
              <strong>Path Length</strong>
              <div className="metric-value">{result.path.length}</div>
            </div>
          </div>

          <div className="plots-grid">
            <Heatmap
              title="Before Optimization"
              grid={grid}
              heatmap={result.initial_heatmap}
              routerPosition={routerPosition}
              deadZoneThreshold={Number(threshold)}
              path={null}
              showPath={false}
            />
            <Heatmap
              title="After Optimization"
              grid={grid}
              heatmap={result.heatmap}
              routerPosition={animatedRouterPosition}
              deadZoneThreshold={Number(threshold)}
              path={pathUntilStep || result.path}
              showPath={true}
            />
          </div>
          <p className="tip">
            Color bar values (0.0 to 1.0) are signal strength: 0 means very weak/no signal, 1 means strongest signal. Walls are dark squares,
            dead zones are blue X markers (signal below threshold), and the router is the yellow star.
          </p>
        </div>
      ) : null}
    </div>
  );
}

export default App;

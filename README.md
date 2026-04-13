# WiFi Router Optimization System

A full-stack AI project that optimizes WiFi router placement inside a 2D indoor layout using a hill climbing algorithm.

## Tech Stack

- Frontend: React.js + Plotly.js
- Backend: FastAPI (Python)
- Optimization/AI: NumPy + Hill Climbing

## Objective

Given a 2D grid map of an indoor space:

- `0` = empty cell
- `1` = wall/obstacle

find a router location that:

- maximizes coverage
- minimizes dead zones

## Project Structure

```text
backend/
  algorithm.py
  main.py
  requirements.txt

frontend/
  package.json
  public/
    index.html
  src/
    App.js
    index.js
    styles.css
    components/
      Grid.js
      Heatmap.js
```

## How It Works

### Signal Model

- Base signal strength decays with distance:
  - `strength = 1 / (1 + signal_decay * distance)`
- Walls reduce effective signal along line-of-sight using a wall penalty.
- Heatmap values are normalized between `0` and `1`.

### Coverage Score

- A cell is considered covered if `signal >= threshold`.
- Coverage score = covered open cells / total open cells.
- Dead zones are cells below threshold.

### Hill Climbing

- Start from initial position.
- Check neighbors (up/down/left/right).
- Move to the best neighbor if improvement exists.
- Tie-breaker on plateaus uses stronger average signal.
- Supports limited sideways moves (`max_sideways_moves`) to traverse flat regions.
- Optional random restarts improve global search.

## Features

- Interactive grid editor:
  - Left-click: toggle wall
  - Right-click: set router
- Adjustable grid size
- Adjustable optimization parameters:
  - signal decay
  - wall penalty
  - coverage threshold
  - random restarts
  - max steps
  - max sideways moves
- Before vs after heatmap comparison
- Hill climb path animation
- Visual overlays:
  - walls
  - dead zones
  - router marker
  - optimization path

## API

### `POST /optimize`

Request body:

```json
{
  "grid": [[0,1,0],[0,0,0],[1,0,0]],
  "initial_position": [1, 1],
  "signal_decay": 1.0,
  "wall_penalty": 0.25,
  "threshold": 0.15,
  "restarts": 5,
  "max_steps": 250,
  "max_sideways_moves": 20,
  "seed": 42
}
```

Response body:

```json
{
  "optimal_position": [2, 3],
  "coverage_score": 0.78,
  "heatmap": [[0.9, 0.7], [0.5, 0.2]],
  "iterations": 31,
  "path": [[1,1], [1,2], [2,2], [2,3]],
  "initial_coverage_score": 0.62,
  "initial_heatmap": [[0.7, 0.5], [0.4, 0.1]]
}
```

### `GET /health`

Returns backend health status.

## Setup and Run

## 1. Backend

```powershell
cd "backend"
python -m venv .venv
.\.venv\Scripts\activate
pip install -r requirements.txt
python -m uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

Backend URLs:

- API docs: `http://127.0.0.1:8000/docs`
- Health: `http://127.0.0.1:8000/health`

## 2. Frontend

```powershell
cd "frontend"
npm install
npm start
```

Frontend URL:

- `http://localhost:3000`

## Coordinate Notes

- Internal grid indexing is `(row, col)`.
- Visualization is configured with origin at the bottom for y-axis labels.
- Router position and path values are returned in `(row, col)` format.

## Common Issues

- `uvicorn is not recognized`:
  - Use `.\.venv\Scripts\python -m uvicorn ...` inside `backend`.
- Frontend not loading:
  - Ensure backend is running at `127.0.0.1:8000`.
- Push to GitHub missing frontend:
  - Make sure frontend is tracked as normal files (not submodule pointer).

## Future Improvements

- Add multi-router optimization
- Add probabilistic wall attenuation model
- Add map import/export (JSON)
- Add algorithm comparison (Simulated Annealing / Genetic Algorithm)

## License

This project is for educational and academic use.

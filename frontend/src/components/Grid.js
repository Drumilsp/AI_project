import React from "react";

function Grid({ grid, routerPosition, onToggleWall, onSetRouter }) {
  const visualRows = [...grid].reverse();

  return (
    <div className="grid-wrapper">
      {visualRows.map((row, visualR) => {
        const actualR = grid.length - 1 - visualR;
        return (
          <div key={actualR} className="grid-row">
            {row.map((cell, c) => {
              const isRouter = routerPosition && routerPosition[0] === actualR && routerPosition[1] === c;
              const classes = ["grid-cell"];

              if (cell === 1) classes.push("wall");
              if (isRouter) classes.push("router");

              return (
                <button
                  key={`${actualR}-${c}`}
                  className={classes.join(" ")}
                  onClick={() => onToggleWall(actualR, c)}
                  onContextMenu={(event) => {
                    event.preventDefault();
                    onSetRouter(actualR, c);
                  }}
                  title="Left click: toggle wall | Right click: set router"
                >
                  {isRouter ? "R" : ""}
                </button>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

export default Grid;

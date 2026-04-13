import React from "react";
import Plot from "react-plotly.js";

function buildOverlay(grid = [], routerPosition) {
  const wallsX = [];
  const wallsY = [];

  grid.forEach((row, r) => {
    row.forEach((cell, c) => {
      if (cell === 1) {
        wallsX.push(c);
        wallsY.push(r);
      }
    });
  });

  return {
    wallTrace: {
      x: wallsX,
      y: wallsY,
      mode: "markers",
      type: "scatter",
      marker: {
        symbol: "square",
        size: 16,
        color: "rgba(40,40,40,0.9)",
        line: { width: 1, color: "#111" },
      },
      name: "Walls",
    },
    routerTrace: routerPosition
      ? {
          x: [routerPosition[1]],
          y: [routerPosition[0]],
          mode: "markers",
          type: "scatter",
          marker: {
            symbol: "star",
            size: 18,
            color: "#ffb703",
            line: { width: 1, color: "#7f4f24" },
          },
          name: "Router",
        }
      : null,
  };
}

function Heatmap({ title, grid = [], heatmap, routerPosition, deadZoneThreshold = 0.15, path, showPath }) {
  if (!heatmap || !Array.isArray(heatmap) || heatmap.length === 0) {
    return null;
  }

  const { wallTrace, routerTrace } = buildOverlay(grid, routerPosition);

  // ensure grid dimensions match heatmap when possible
  const rows = heatmap.length;
  const cols = Array.isArray(heatmap[0]) ? heatmap[0].length : 0;
  const xAxis = Array.from({ length: cols }, (_, i) => i);
  const yAxis = Array.from({ length: rows }, (_, i) => i);

  const deadZones = [];
  const deadZonesY = [];
  heatmap.forEach((row, r) => {
    row.forEach((value, c) => {
      if (grid[r]?.[c] === 0 && value < deadZoneThreshold) {
        deadZones.push(c);
        deadZonesY.push(r);
      }
    });
  });

  const traces = [
    {
      z: heatmap,
      x: xAxis,
      y: yAxis,
      type: "heatmap",
      colorscale: "YlOrRd",
      zmin: 0,
      zmax: 1,
      colorbar: { title: "Signal (0-1)", x: 1.02, xpad: 6, thickness: 18 },
      hovertemplate: "x:%{x}<br>y:%{y}<br>signal:%{z:.3f}<extra></extra>",
      name: "Signal",
    },
    wallTrace,
    {
      x: deadZones,
      y: deadZonesY,
      mode: "markers",
      type: "scatter",
      marker: {
        symbol: "x",
        size: 8,
        color: "#1d3557",
      },
      name: "Dead Zones",
    },
  ];

  if (routerTrace) traces.push(routerTrace);

  if (showPath && path && path.length > 1) {
    traces.push({
      x: path.map((step) => step[1]),
      y: path.map((step) => step[0]),
      mode: "lines+markers",
      type: "scatter",
      line: { color: "#219ebc", width: 3 },
      marker: { size: 8, color: "#023047" },
      name: "Hill Climb Path",
    });
  }

  return (
    <div className="plot-container">
      <h3>{title}</h3>
      <Plot
        data={traces}
        layout={{
          autosize: true,
          margin: { l: 40, r: 260, t: 30, b: 40 },
          yaxis: {
            range: [-0.5, rows - 0.5],
            tickmode: "array",
            tickvals: yAxis,
            ticktext: yAxis.map(String),
            scaleanchor: "x",
            scaleratio: 1,
            constrain: "domain",
            zeroline: false,
          },
          xaxis: {
            range: [-0.5, cols - 0.5],
            tickmode: "array",
            tickvals: xAxis,
            ticktext: xAxis.map(String),
            constrain: "domain",
            zeroline: false,
          },
          legend: {
            x: 1.25,
            y: 1,
            xanchor: "left",
            yanchor: "top",
            bgcolor: "rgba(255,255,255,0.85)",
          },
          showlegend: true,
        }}
        style={{ width: "100%", height: "420px" }}
        config={{ responsive: true }}
      />
    </div>
  );
}

export default Heatmap;

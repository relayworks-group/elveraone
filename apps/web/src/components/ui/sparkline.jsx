import * as React from 'react';

function Sparkline({ points, color = '#0f172a', width = 100, height = 28, fill = true, strokeWidth = 1.5 }) {
  if (!points?.length) return null;
  const max = Math.max(...points);
  const min = Math.min(...points);
  const range = max - min || 1;
  const step = width / (points.length - 1);
  const path = points
    .map((v, i) => `${i ? 'L' : 'M'} ${i * step} ${height - ((v - min) / range) * height * 0.85 - 2}`)
    .join(' ');
  const fillPath = `${path} L ${width} ${height} L 0 ${height} Z`;
  return (
    <svg width={width} height={height} className="block">
      {fill && <path d={fillPath} fill={color} opacity="0.10" />}
      <path
        d={path}
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export { Sparkline };

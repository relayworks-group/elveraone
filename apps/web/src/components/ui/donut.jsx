import * as React from 'react';
import ReactECharts from 'echarts-for-react';

function Donut({ segments, size = 100, thickness = 14 }) {
  if (!segments?.length) return null;

  // Translate (size, thickness) to inner/outer radii in pixels for eCharts.
  const outer = size / 2;
  const inner = Math.max(outer - thickness, 0);

  const option = {
    tooltip: {
      trigger: 'item',
      backgroundColor: '#0f172a',
      borderColor: '#0f172a',
      textStyle: { color: '#fff', fontSize: 11 },
      padding: [6, 10],
    },
    series: [
      {
        type: 'pie',
        radius: [inner, outer],
        avoidLabelOverlap: false,
        label: { show: false },
        labelLine: { show: false },
        emphasis: { scale: false },
        data: segments.map((s, i) => ({
          name: s.label || `Segment ${i + 1}`,
          value: s.value,
          itemStyle: { color: s.color, borderColor: '#fff', borderWidth: 2 },
        })),
      },
    ],
    animationDuration: 600,
  };

  return (
    <ReactECharts option={option} style={{ width: size, height: size }} opts={{ renderer: 'svg' }} notMerge />
  );
}

export { Donut };

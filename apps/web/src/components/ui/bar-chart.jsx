import * as React from 'react';
import ReactECharts from 'echarts-for-react';

function abbreviate(n) {
  if (n == null || Number.isNaN(n)) return '';
  const abs = Math.abs(n);
  if (abs >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (abs >= 1_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return String(n);
}

function BarChart({
  data,
  height = 180,
  color = '#3b82f6',
  altColor = '#cbd5e1',
  labels,
  seriesNames,
  valuePrefix = '$',
  valueSuffix = 'K',
  showYAxis = true,
  showGrid = true,
  showLegend = false,
}) {
  if (!data?.length) return null;

  const isPaired = Array.isArray(data[0]);
  const series = isPaired
    ? [
        {
          name: seriesNames?.[0] || 'Series A',
          type: 'bar',
          data: data.map((d) => d[0]),
          itemStyle: { color, borderRadius: [4, 4, 0, 0] },
          emphasis: { itemStyle: { color: shade(color, -10) } },
          barMaxWidth: 14,
          barGap: '25%',
        },
        {
          name: seriesNames?.[1] || 'Series B',
          type: 'bar',
          data: data.map((d) => d[1]),
          itemStyle: { color: altColor, borderRadius: [4, 4, 0, 0] },
          emphasis: { itemStyle: { color: shade(altColor, -10) } },
          barMaxWidth: 14,
        },
      ]
    : [
        {
          name: seriesNames?.[0] || 'Value',
          type: 'bar',
          data,
          itemStyle: { color, borderRadius: [4, 4, 0, 0] },
          emphasis: { itemStyle: { color: shade(color, -10) } },
          barMaxWidth: 22,
        },
      ];

  const format = (v) => `${valuePrefix}${abbreviate(v)}${valueSuffix && abs(v) >= 1000 ? '' : ''}`;

  const option = {
    grid: {
      top: 14,
      right: 8,
      bottom: labels ? 26 : 8,
      left: showYAxis ? 42 : 8,
      containLabel: false,
    },
    tooltip: {
      trigger: 'axis',
      axisPointer: {
        type: 'shadow',
        shadowStyle: { color: 'rgba(15, 23, 42, 0.04)' },
      },
      backgroundColor: '#0f172a',
      borderWidth: 0,
      textStyle: { color: '#fff', fontSize: 11 },
      padding: [8, 12],
      formatter: (params) => {
        const head = `<div style="font-size:10px;color:rgba(255,255,255,0.6);margin-bottom:4px">${params[0].axisValueLabel || params[0].name}</div>`;
        const rows = params
          .map((p) => {
            const dot = `<span style="display:inline-block;width:8px;height:8px;border-radius:2px;background:${p.color};margin-right:6px;vertical-align:middle"></span>`;
            return `<div style="display:flex;justify-content:space-between;gap:16px;line-height:18px"><span>${dot}${p.seriesName}</span><span style="font-weight:600;font-variant-numeric:tabular-nums">${valuePrefix}${abbreviate(p.value)}</span></div>`;
          })
          .join('');
        return head + rows;
      },
    },
    legend:
      showLegend && seriesNames
        ? {
            data: seriesNames,
            right: 0,
            top: -4,
            icon: 'roundRect',
            itemWidth: 10,
            itemHeight: 10,
            textStyle: { color: '#64748b', fontSize: 11 },
          }
        : undefined,
    xAxis: {
      type: 'category',
      data: labels || data.map((_, i) => i),
      axisLine: { lineStyle: { color: '#e2e8f0' } },
      axisTick: { show: false },
      axisLabel: labels ? { color: '#94a3b8', fontSize: 10, margin: 10 } : { show: false },
    },
    yAxis: {
      type: 'value',
      show: showYAxis,
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: {
        color: '#94a3b8',
        fontSize: 10,
        margin: 8,
        formatter: (v) => (v === 0 ? '0' : `${valuePrefix}${abbreviate(v)}`),
      },
      splitLine: showGrid ? { lineStyle: { color: '#f1f5f9', type: 'dashed' } } : { show: false },
    },
    series,
    animationDuration: 700,
    animationEasing: 'cubicOut',
  };

  return (
    <ReactECharts option={option} style={{ height, width: '100%' }} opts={{ renderer: 'svg' }} notMerge />
  );
}

function abs(n) {
  return Math.abs(n || 0);
}

/** Darken/lighten a hex color by a percent — used for hover emphasis. */
function shade(hex, percent) {
  if (!hex || !hex.startsWith('#')) return hex;
  const num = parseInt(hex.slice(1), 16);
  const r = (num >> 16) & 0xff;
  const g = (num >> 8) & 0xff;
  const b = num & 0xff;
  const adj = (c) => Math.max(0, Math.min(255, Math.round(c + (c * percent) / 100)));
  const out = (adj(r) << 16) | (adj(g) << 8) | adj(b);
  return `#${out.toString(16).padStart(6, '0')}`;
}

export { BarChart };

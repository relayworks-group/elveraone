import { useEffect, useMemo, useRef } from 'react';
import ReactECharts from 'echarts-for-react';
import { fmt } from '@/lib/fmt';

// Wraps ReactECharts in a ResizeObserver so the chart resizes when
// its container changes width. echarts-for-react only listens to
// `window.resize` by default, which means container changes (like
// the AppLayout sidebar toggle) don't propagate — the SVG keeps its
// original width and the main content area overflows horizontally.
//
// `min-width: 0` on the wrapper is the second half of the fix —
// without it, the wrapper sits inside a flex/grid track at its
// content's intrinsic width and refuses to shrink.
function ResponsiveChart({ option, height, opts }) {
  const wrapRef = useRef(null);
  const chartRef = useRef(null);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(() => {
      const inst = chartRef.current?.getEchartsInstance?.();
      if (inst) inst.resize();
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div ref={wrapRef} style={{ width: '100%', height, minWidth: 0 }} className="min-w-0">
      <ReactECharts
        ref={chartRef}
        option={option}
        style={{ width: '100%', height: '100%' }}
        opts={opts || { renderer: 'svg' }}
        notMerge
        lazyUpdate
      />
    </div>
  );
}

// AU money formatter used by every tooltip + axis label.
const compactMoney = (v) => {
  const n = Number(v) || 0;
  const a = Math.abs(n);
  if (a >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`;
  if (a >= 1_000) return `$${(n / 1_000).toFixed(0)}k`;
  return `$${Math.round(n)}`;
};

// Common option base — slate-on-white theme, JetBrains-style mono.
const themeBase = {
  textStyle: { fontFamily: 'inherit' },
  // Let ECharts reserve space for axis labels — robust across data
  // widths and label rotations.
  grid: { left: 8, right: 16, top: 16, bottom: 8, containLabel: true },
};

const palette = {
  blue: '#3b82f6',
  emerald: '#10b981',
  amber: '#f59e0b',
  rose: '#f43f5e',
  slate: '#94a3b8',
  purple: '#a855f7',
  sky: '#0ea5e9',
};

// ── Sparkline ────────────────────────────────────────────────────
// 80×26 inline KPI trend. Smooth area, no axes/labels.
export function Sparkline({ data = [], color = '#3b82f6', width = 80, height = 26 }) {
  const option = useMemo(
    () => ({
      grid: { left: 0, right: 0, top: 2, bottom: 2 },
      xAxis: { type: 'category', show: false, boundaryGap: false },
      yAxis: { type: 'value', show: false, scale: true },
      tooltip: { show: false },
      series: [
        {
          type: 'line',
          smooth: true,
          symbol: 'none',
          lineStyle: { color, width: 1.5 },
          areaStyle: {
            color: {
              type: 'linear',
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: `${color}40` },
                { offset: 1, color: `${color}00` },
              ],
            },
          },
          data,
        },
      ],
      animation: false,
    }),
    [data, color],
  );
  if (!data || data.length === 0) {
    return <div style={{ width, height }} />;
  }
  return <ReactECharts option={option} style={{ width, height }} opts={{ renderer: 'svg' }} notMerge />;
}

// ── Area chart ───────────────────────────────────────────────────
// Trend over time with hover tooltip + dashed crosshair.
export function AreaChart({ series, color = palette.blue, height = 260, valueFmt }) {
  const labels = series.map((p) => p.label);
  const values = series.map((p) => p.value);
  // Stabilise the fallback formatter so useMemo deps don't change
  // every render (its identity would otherwise flip on each call).
  const tooltipFmt = useMemo(() => valueFmt || ((v) => fmt.moneyFull(v)), [valueFmt]);

  const option = useMemo(
    () => ({
      ...themeBase,
      tooltip: {
        trigger: 'axis',
        axisPointer: {
          type: 'line',
          lineStyle: { color, width: 1, type: 'dashed' },
        },
        backgroundColor: '#0f172a',
        borderWidth: 0,
        padding: [8, 10],
        textStyle: { color: '#fff', fontSize: 11 },
        confine: true,
        position: (pt) => [pt[0] + 12, 8],
        formatter: (p) => {
          const v = p?.[0]?.value ?? 0;
          const l = p?.[0]?.axisValueLabel ?? '';
          return `<div style="font-weight:600">${tooltipFmt(v)}</div><div style="opacity:.7;font-size:10px">${l}</div>`;
        },
      },
      xAxis: {
        type: 'category',
        data: labels,
        axisLine: { lineStyle: { color: '#e2e8f0' } },
        axisLabel: { color: '#94a3b8', fontSize: 10 },
        axisTick: { show: false },
      },
      yAxis: {
        type: 'value',
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: { color: '#94a3b8', fontSize: 10, formatter: compactMoney },
        splitLine: { lineStyle: { color: '#e2e8f0' } },
      },
      series: [
        {
          type: 'line',
          smooth: true,
          symbol: 'circle',
          symbolSize: 6,
          showSymbol: false,
          emphasis: { focus: 'series', symbolSize: 8 },
          lineStyle: { color, width: 2 },
          itemStyle: { color, borderColor: '#fff', borderWidth: 2 },
          areaStyle: {
            color: {
              type: 'linear',
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: `${color}38` },
                { offset: 1, color: `${color}00` },
              ],
            },
          },
          data: values,
        },
      ],
    }),
    [labels, values, color, tooltipFmt],
  );

  return <ResponsiveChart option={option} height={height} />;
}

// ── Bar chart (one or more series) ─────────────────────────────
//
// Plain ECharts vertical bars. `series` is `[{ name, data, color }]`
// where each `data` entry is either a number or an object of the form
// `{ value, itemStyle }` for per-bar styling (used by Trial Balance
// to colour each bar by the natural side of the account).
//
// `showLegend={false}` suppresses the inline legend when the calling
// section already labels the series.
//
// `containLabel: true` lets ECharts auto-size grid margins around
// rotated x-axis labels and the y-axis money strings — much more
// robust than the hand-tuned `bottom: 56` I had before.
export function BarChart({ labels, series, height = 240, valueFmt, showLegend = true }) {
  const fmtVal = useMemo(() => valueFmt || ((v) => fmt.moneyFull(v)), [valueFmt]);
  const rotateLabels = labels.length > 6;
  const option = useMemo(
    () => ({
      textStyle: { fontFamily: 'inherit' },
      // containLabel: true → ECharts reserves space for axis labels
      // so a long y-axis money string or a rotated x-axis label
      // never gets clipped by the chart edge.
      grid: {
        left: 8,
        right: 16,
        top: showLegend ? 28 : 8,
        bottom: 8,
        containLabel: true,
      },
      legend: showLegend
        ? {
            right: 0,
            top: 0,
            icon: 'roundRect',
            itemWidth: 10,
            itemHeight: 10,
            textStyle: { color: '#475569', fontSize: 11 },
          }
        : { show: false },
      tooltip: {
        trigger: 'axis',
        axisPointer: {
          type: 'shadow',
          shadowStyle: { color: 'rgba(15, 23, 42, 0.04)' },
        },
        backgroundColor: '#0f172a',
        borderWidth: 0,
        padding: [8, 10],
        textStyle: { color: '#fff', fontSize: 11 },
        // Float at the top of the canvas so the tooltip never sits
        // over the bar it's describing. confine: true keeps it
        // inside the chart container even at the edges.
        confine: true,
        position: (pt) => [pt[0] + 12, 8],
        formatter: (params) =>
          `<div style="font-weight:600;margin-bottom:4px">${params[0]?.axisValueLabel || ''}</div>` +
          params
            .filter((p) => p.value !== undefined && p.value !== null)
            .map(
              (p) =>
                `<div style="display:flex;gap:12px;align-items:center"><span style="display:inline-block;width:8px;height:8px;border-radius:2px;background:${p.color}"></span><span style="opacity:.7">${p.seriesName}</span><span style="margin-left:auto;font-weight:600">${fmtVal(p.value)}</span></div>`,
            )
            .join(''),
      },
      xAxis: {
        type: 'category',
        data: labels,
        axisLine: { lineStyle: { color: '#e2e8f0' } },
        axisTick: { show: false },
        axisLabel: {
          color: '#64748b',
          fontSize: 10,
          interval: 0,
          rotate: rotateLabels ? 30 : 0,
          margin: 8,
          // Don't truncate — `containLabel: true` lets ECharts grow
          // the bottom margin to fit whatever the label renders to.
          // Truncation here was hiding 80% of multi-word account
          // names ("Wages & Salaries" → "Wages & Salar…").
        },
      },
      yAxis: {
        type: 'value',
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: { color: '#94a3b8', fontSize: 10, formatter: compactMoney },
        splitLine: { lineStyle: { color: '#e2e8f0' } },
      },
      series: series.map((s) => ({
        name: s.name,
        type: 'bar',
        data: s.data,
        // Let ECharts auto-size bars relative to category width
        // (barCategoryGap) — produces nicely proportioned bars
        // regardless of how many columns + series there are.
        barMaxWidth: 28,
        barCategoryGap: '40%',
        itemStyle: { color: s.color, borderRadius: [3, 3, 0, 0] },
        emphasis: { focus: 'series' },
      })),
    }),
    [labels, series, fmtVal, showLegend, rotateLabels],
  );
  return <ResponsiveChart option={option} height={height} />;
}

// ── Donut chart ──────────────────────────────────────────────────
export function Donut({ segments, height = 220, formatCenter }) {
  // Each segment: { name, value, color }
  const total = useMemo(() => segments.reduce((s, x) => s + (Number(x.value) || 0), 0), [segments]);
  const option = useMemo(
    () => ({
      tooltip: {
        trigger: 'item',
        backgroundColor: '#0f172a',
        borderWidth: 0,
        textStyle: { color: '#fff', fontSize: 11 },
        formatter: (p) =>
          `<div style="font-weight:600">${p.name}</div><div style="opacity:.7">${fmt.moneyFull(p.value)} · ${p.percent}%</div>`,
      },
      legend: {
        bottom: 0,
        icon: 'roundRect',
        itemWidth: 8,
        itemHeight: 8,
        textStyle: { color: '#475569', fontSize: 11 },
      },
      series: [
        {
          type: 'pie',
          radius: ['58%', '78%'],
          center: ['50%', '45%'],
          avoidLabelOverlap: false,
          label: { show: false },
          labelLine: { show: false },
          data: segments.map((s) => ({
            name: s.name,
            value: s.value,
            itemStyle: { color: s.color },
          })),
        },
      ],
      graphic: formatCenter
        ? [
            {
              type: 'text',
              left: 'center',
              top: '38%',
              style: {
                text: formatCenter(total),
                font: 'bold 18px inherit',
                fill: '#0f172a',
              },
            },
            {
              type: 'text',
              left: 'center',
              top: '52%',
              style: {
                text: 'Total',
                font: '10px inherit',
                fill: '#94a3b8',
              },
            },
          ]
        : undefined,
    }),
    [segments, formatCenter, total],
  );
  return <ResponsiveChart option={option} height={height} />;
}

// Export palette so callers stay consistent.
export const chartPalette = palette;

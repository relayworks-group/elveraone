import * as React from "react";

function BarChart({ data, height = 140, color = "#3b82f6", altColor = "#cbd5e1", labels }) {
  if (!data?.length) return null;
  const isPaired = Array.isArray(data[0]);
  const max = Math.max(...data.flat()) || 1;
  return (
    <div className="w-full">
      <div className="flex items-end gap-3 w-full" style={{ height }}>
        {data.map((d, i) => (
          <div key={i} className="flex-1 flex items-end justify-center gap-1 h-full">
            {(isPaired ? d : [d]).map((v, j) => (
              <div
                key={j}
                className="rounded-t-md transition-all hover:opacity-80"
                style={{
                  height: `${(v / max) * 100}%`,
                  width: isPaired ? 14 : 22,
                  background: j === 0 ? color : altColor,
                }}
              />
            ))}
          </div>
        ))}
      </div>
      {labels && (
        <div className="flex gap-3 mt-2">
          {labels.map((l, i) => (
            <div key={i} className="flex-1 text-center text-[10px] text-slate-400">{l}</div>
          ))}
        </div>
      )}
    </div>
  );
}

export { BarChart };

// Tiny CSV writer — RFC 4180 conformant for the cases we hit:
// quotes around fields containing commas, quotes, or newlines; double
// quotes for embedded quotes.
export function toCSV(rows, headers) {
  const head = headers.map((h) => h.label).join(',');
  const body = rows
    .map((r) =>
      headers
        .map((h) => {
          const v = typeof h.get === 'function' ? h.get(r) : r[h.key];
          return escape(v);
        })
        .join(','),
    )
    .join('\n');
  return `${head}\n${body}\n`;
}

function escape(v) {
  if (v === undefined || v === null) return '';
  const s = typeof v === 'number' ? v.toFixed(2) : String(v);
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

// Trigger a browser download of the CSV string.
export function downloadCSV(filename, csv) {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

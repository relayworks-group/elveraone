// Turn a list of dated values into monthly buckets — used by
// P&L / Cash Flow / BAS to feed `<AreaChart>` and `<BarChart>`.
// Dates are local; the buckets carry the short month name ("Jul")
// for x-axis labels.

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function monthlyBuckets({ from, to, today = new Date() }) {
  const start = from ? new Date(from) : new Date(today.getFullYear(), today.getMonth() - 11, 1);
  const end = to ? new Date(to) : today;
  const out = [];
  const cur = new Date(start.getFullYear(), start.getMonth(), 1);
  while (cur <= end) {
    const key = `${cur.getFullYear()}-${String(cur.getMonth() + 1).padStart(2, '0')}`;
    out.push({
      key,
      year: cur.getFullYear(),
      month: cur.getMonth(),
      label: MONTHS[cur.getMonth()],
      value: 0,
      extras: {},
    });
    cur.setMonth(cur.getMonth() + 1);
  }
  return out;
}

export function bucketize(entries, getValue, getDate, options = {}) {
  const buckets = monthlyBuckets(options);
  const byKey = Object.fromEntries(buckets.map((b) => [b.key, b]));
  for (const e of entries) {
    const d = new Date(getDate(e));
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    if (byKey[key]) byKey[key].value += Number(getValue(e)) || 0;
  }
  return buckets;
}

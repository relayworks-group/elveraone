export const fmt = {
  money: (n, currency = 'AUD') =>
    new Intl.NumberFormat('en-AU', { style: 'currency', currency, maximumFractionDigits: 0 }).format(n),
  moneyFull: (n, currency = 'AUD') =>
    new Intl.NumberFormat('en-AU', { style: 'currency', currency }).format(n),
  num: (n) => new Intl.NumberFormat('en-AU').format(n),
  pct: (n, d = 1) => `${n >= 0 ? '+' : ''}${n.toFixed(d)}%`,
};

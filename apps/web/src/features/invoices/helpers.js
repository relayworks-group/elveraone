// Derived totals over a list of line items. The server is authoritative
// — these helpers just power the live preview while the user edits.
const GST_RATE = 0.1;

// GST-EXCLUSIVE line base (the subtotal contribution). For an inclusive
// line the rate already contains GST, so back it out — mirrors the server's
// computeLine (INV-104).
export function lineAmount(line) {
  const qty = Number(line?.quantity ?? line?.qty ?? 0);
  const rate = Number(line?.rate ?? line?.price ?? 0);
  const gross = qty * rate;
  if ((line?.gst_status || 'gst') === 'gst' && line?.gst_mode === 'inclusive') {
    return gross / (1 + GST_RATE);
  }
  return gross;
}

export function lineGst(line) {
  if ((line?.gst_status || 'gst') !== 'gst') return 0;
  const qty = Number(line?.quantity ?? line?.qty ?? 0);
  const rate = Number(line?.rate ?? line?.price ?? 0);
  const gross = qty * rate;
  if (line?.gst_mode === 'inclusive') return gross - gross / (1 + GST_RATE);
  return gross * GST_RATE;
}

export function totalsFor(items = []) {
  let sub = 0;
  let gst = 0;
  for (const it of items) {
    sub += lineAmount(it);
    gst += lineGst(it);
  }
  return {
    subtotal: round2(sub),
    gst_total: round2(gst),
    total: round2(sub + gst),
  };
}

export function balanceFor(invoice) {
  if (!invoice) return 0;
  return round2(Number(invoice.total ?? 0) - Number(invoice.paid_amount ?? 0));
}

export function daysOverdue(invoice) {
  if (!invoice?.due_date) return 0;
  if (['paid', 'draft', 'void'].includes(invoice.status)) return 0;
  const due = new Date(invoice.due_date);
  if (Number.isNaN(due.getTime())) return 0;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const ms = today.getTime() - due.getTime();
  const d = Math.floor(ms / 86_400_000);
  return d > 0 ? d : 0;
}

export function formatShortDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-AU', { day: 'numeric', month: 'short' });
}

export function formatLongDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

// Add `days` to an ISO date string and return another ISO date string.
export function addDays(iso, days) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  d.setDate(d.getDate() + Number(days || 0));
  return d.toISOString().slice(0, 10);
}

function round2(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

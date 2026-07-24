// Visual mapping for invoice statuses. Tones match the design's status
// palette: draft/void = slate, sent = blue, partial = amber, paid =
// green, overdue = red.
export const INVOICE_STATUS = {
  draft: { label: 'Draft', tone: 'slate', dot: 'bg-slate-400' },
  approved: { label: 'Approved', tone: 'purple', dot: 'bg-purple-500' },
  sent: { label: 'Sent', tone: 'blue', dot: 'bg-blue-500' },
  partial: { label: 'Part-paid', tone: 'amber', dot: 'bg-amber-500' },
  paid: { label: 'Paid', tone: 'green', dot: 'bg-emerald-500' },
  overdue: { label: 'Overdue', tone: 'red', dot: 'bg-rose-500' },
  void: { label: 'Void', tone: 'slate', dot: 'bg-slate-300' },
};

export const STATUS_FILTER_ORDER = ['all', 'draft', 'approved', 'sent', 'partial', 'overdue', 'paid'];

// AU GST classifications shown in the line items editor. The new
// design only surfaces gst/gst_free; we keep input-taxed/export
// available as advanced options for compliance use.
export const GST_STATUS_OPTIONS = [
  { v: 'gst', l: 'GST 10%' },
  { v: 'gst_free', l: 'GST-free' },
  { v: 'input_taxed', l: 'Input-taxed' },
  { v: 'export', l: 'Export' },
];

// Common Net-X terms. `days` is the offset added to issue_date to
// compute the due_date when the user picks one.
export const INV_TERMS = [
  { id: 'due_receipt', label: 'Due on receipt', days: 0 },
  { id: 'net7', label: 'Net 7', days: 7 },
  { id: 'net14', label: 'Net 14', days: 14 },
  { id: 'net30', label: 'Net 30', days: 30 },
  { id: 'net60', label: 'Net 60', days: 60 },
];

export function termLabelToDays(label) {
  const found = INV_TERMS.find((t) => t.label === label);
  return found?.days ?? 14;
}

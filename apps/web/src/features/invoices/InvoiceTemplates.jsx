import { cn } from '@/lib/cn';
import { INVOICE_STATUS } from './constants';

/**
 * Selectable invoice designs (INV-106) — ported from the shared design pack
 * (Editorial · Corporate · Minimal · Bold · Sidebar · Premium). Every
 * template renders the SAME real invoice data (invoice + business settings +
 * workspace) in a different A4 layout, used by the detail page, the settings
 * gallery/preview, and browser print-to-PDF.
 */
export const INVOICE_TEMPLATES = [
  { id: 'editorial', name: 'Editorial', desc: 'Serif masthead · amount-due panel' },
  { id: 'corporate', name: 'Corporate', desc: 'Ruled table · blue accent' },
  { id: 'minimal', name: 'Minimal', desc: 'Swiss · whitespace · mono' },
  { id: 'bold', name: 'Bold', desc: 'Dark header · big amount' },
  { id: 'sidebar', name: 'Sidebar', desc: 'Statement · dark rail' },
  { id: 'premium', name: 'Premium', desc: 'Boutique · warm paper' },
];

// ── Type tokens (match the design pack) ─────────────────────────────────────
const serif = { fontFamily: '"Newsreader", Georgia, serif' };
const mono = { fontFamily: '"JetBrains Mono", ui-monospace, monospace' };
const sans = { fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif' };

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
const aud = (n) =>
  '$' + Number(n || 0).toLocaleString('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const audPlain = (n) =>
  Number(n || 0).toLocaleString('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtDate = (s) => {
  if (!s) return '—';
  const d = s instanceof Date ? s : new Date(s);
  return Number.isNaN(d.getTime())
    ? '—'
    : d.toLocaleDateString('en-AU', { day: '2-digit', month: 'short', year: 'numeric' });
};

// Map the invoice status onto the design's colour preset + label.
const STATUS_PRESET = {
  paid: { key: 'paid', ink: '#047857', soft: '#ECFDF5', line: '#A7F3D0' },
  overdue: { key: 'overdue', ink: '#b91c1c', soft: '#FEF2F2', line: '#FECACA' },
  partial: { key: 'partial', ink: '#b45309', soft: '#FFFBEB', line: '#FDE68A' },
  due: { key: 'due', ink: '#1d4ed8', soft: '#EFF6FF', line: '#BFDBFE' },
};
function statusOf(invoice) {
  const s = invoice.status;
  const base =
    STATUS_PRESET[s === 'paid' ? 'paid' : s === 'overdue' ? 'overdue' : s === 'partial' ? 'partial' : 'due'];
  return { ...base, short: (INVOICE_STATUS[s]?.label || s || 'Draft').toUpperCase() };
}

// Real-data version of the design's `useInvoice` / SELLER / BUYER / PAY.
function prep({ invoice, businessSettings, workspace, balance, od }) {
  const bs = businessSettings || {};
  const split = (v) =>
    String(v || '')
      .split('\n')
      .map((x) => x.trim())
      .filter(Boolean);
  const seller = {
    name: workspace?.name || bs.business_name || 'Your business',
    abn: bs.abn || bs.abn_acn || '',
    addr: split(bs.business_address),
    email: bs.business_email || '',
    phone: bs.business_phone || '',
    logoUrl: workspace?.logo_url || null,
  };
  const buyer = {
    name: invoice.customer_name || '',
    addr: split(invoice.customer_address),
    email: invoice.customer_email || '',
  };
  const rows = (invoice.items || []).map((it) => {
    const amount = Number(it.amount ?? Number(it.quantity) * Number(it.rate)) || 0;
    const gst =
      it.gst_amount != null ? Number(it.gst_amount) : it.gst_status === 'gst' ? round2(amount * 0.1) : 0;
    return {
      name: it.description,
      sku: it.sku || null,
      qty: Number(it.quantity) || 0,
      unit: Number(it.rate) || 0,
      amount,
      gst,
    };
  });
  const pay = {
    account: bs.bank_account_name || '',
    bsb: bs.bank_bsb || '',
    acct: bs.bank_account_number || '',
    billerCode: bs.bpay_biller_code || '',
    ref: invoice.invoice_number || '',
  };
  const hasEft = !!(pay.bsb || pay.acct);
  const hasBpay = !!pay.billerCode;
  const paid = invoice.status === 'paid';
  const dueNoteShort = paid
    ? 'Paid in full'
    : od > 0
      ? `${od} days overdue`
      : invoice.due_date
        ? `Due ${fmtDate(invoice.due_date)}`
        : '';
  return {
    bs,
    seller,
    buyer,
    rows,
    pay,
    hasEft,
    hasBpay,
    hasPay: hasEft || hasBpay,
    paid,
    dueNoteShort,
    subtotal: Number(invoice.subtotal) || 0,
    gst: Number(invoice.gst_total) || 0,
    total: Number(invoice.total) || 0,
    balance,
    payUrl: `${seller.name} · ${invoice.invoice_number} · ${aud(invoice.total)}`,
    footer: bs.invoice_footer || invoice.notes || '',
  };
}

// ── Shared atoms ────────────────────────────────────────────────────────────
function Mark({ size = 22, stroke = '#fff', sw = 2.1 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={stroke}
      strokeWidth={sw}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 2 L20 7 L12 12 L4 7 Z" />
      <path d="M4 7 v6 l8 5 8 -5 V7" opacity="0.55" />
    </svg>
  );
}
function BrandMark({ seller, size = 44, dark = true }) {
  if (seller.logoUrl) {
    return (
      <img
        src={seller.logoUrl}
        alt={seller.name}
        style={{ height: size, width: size, objectFit: 'contain' }}
        className="rounded-xl bg-white"
      />
    );
  }
  return (
    <div
      className="rounded-xl flex items-center justify-center shrink-0"
      style={{ width: size, height: size, background: dark ? '#13171F' : 'rgba(255,255,255,0.1)' }}
    >
      <Mark size={Math.round(size * 0.5)} />
    </div>
  );
}
function LineThumb({ name, className }) {
  return (
    <div className={cn('flex items-center justify-center bg-slate-100 text-slate-500 shrink-0', className)}>
      <span className="text-[11px] font-bold">{(name || '?').trim()[0]?.toUpperCase()}</span>
    </div>
  );
}
function Micro({ children, style, className }) {
  return (
    <p
      className={cn('text-[9.5px] font-semibold uppercase tracking-[0.18em] text-slate-400', className)}
      style={style}
    >
      {children}
    </p>
  );
}
function StatusStamp({ st }) {
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-[0.14em]"
      style={{ color: st.ink, background: st.soft, border: `1px solid ${st.line}` }}
    >
      <span className="w-1.5 h-1.5 rounded-full" style={{ background: st.ink }} />
      {st.short}
    </span>
  );
}
// Deterministic faux QR (visual parity with the design pack). Not a scannable
// payment QR — pay via the EFT/BPAY details shown alongside it.
function PayQR({ url, size = 78, fg = '#13171F' }) {
  const N = 25;
  const cell = size / N;
  let h = 2166136261;
  for (let i = 0; i < url.length; i++) {
    h ^= url.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const rand = (x, y) => {
    let v = (h ^ (x * 73856093) ^ (y * 19349663)) >>> 0;
    v = Math.imul(v ^ (v >>> 15), 2246822519);
    v ^= v >>> 13;
    return ((v >>> 0) % 100) / 100;
  };
  const isFinder = (x, y) => {
    const inBox = (ox, oy) => x >= ox && x < ox + 7 && y >= oy && y < oy + 7;
    return inBox(0, 0) || inBox(N - 7, 0) || inBox(0, N - 7);
  };
  const finderOn = (x, y) => {
    const local = (ox, oy) => {
      const r = Math.max(Math.abs(x - ox - 3), Math.abs(y - oy - 3));
      return r === 2 ? false : r <= 1 || r === 3;
    };
    if (x < 7 && y < 7) return local(0, 0);
    if (x >= N - 7 && y < 7) return local(N - 7, 0);
    if (x < 7 && y >= N - 7) return local(0, N - 7);
    return false;
  };
  const rects = [];
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const on = isFinder(x, y) ? finderOn(x, y) : rand(x, y) > 0.52;
      if (on)
        rects.push(
          <rect
            key={x + '-' + y}
            x={(x * cell).toFixed(2)}
            y={(y * cell).toFixed(2)}
            width={cell.toFixed(2)}
            height={cell.toFixed(2)}
            fill={fg}
          />,
        );
    }
  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      style={{ display: 'block' }}
      shapeRendering="crispEdges"
    >
      <rect width={size} height={size} fill="#fff" />
      {rects}
    </svg>
  );
}

// ─────────────────────────────────────────────────────────── 1 · EDITORIAL
function TplEditorial(props) {
  const d = prep(props);
  const { invoice } = props;
  const st = statusOf(invoice);
  return (
    <div className="bg-white text-slate-900 relative" style={{ ...sans, minHeight: '100%' }}>
      <div className="absolute top-0 left-0 right-0 h-1" style={{ background: '#13171F' }} />
      <div className="px-[52px] pt-[30px] pb-3 flex items-start justify-between gap-6">
        <div className="flex items-start gap-3.5 min-w-0">
          <BrandMark seller={d.seller} size={44} />
          <div className="min-w-0">
            <h1 className="text-[22px] leading-none tracking-tight" style={{ ...serif, fontWeight: 600 }}>
              {d.seller.name}
            </h1>
            {d.seller.abn && (
              <p className="text-[10px] text-slate-400 mt-2" style={mono}>
                ABN {d.seller.abn}
              </p>
            )}
          </div>
        </div>
        <div className="text-right shrink-0">
          <p
            className="text-[30px] leading-none tracking-tight"
            style={{ ...serif, fontWeight: 400, fontStyle: 'italic' }}
          >
            Tax Invoice
          </p>
          <div className="flex items-center justify-end gap-2.5 mt-2.5">
            <span className="text-[11px] px-2 py-1 rounded-md bg-slate-100 text-slate-700" style={mono}>
              {invoice.invoice_number}
            </span>
            <StatusStamp st={st} />
          </div>
        </div>
      </div>
      <div className="mx-[52px] border-t border-slate-100" />

      <div className="px-[52px] py-3 grid grid-cols-[1.1fr_1fr_1.1fr] gap-6">
        <div>
          <Micro>Billed to</Micro>
          <p className="text-[15px] font-semibold mt-2 tracking-tight">{d.buyer.name}</p>
          <div className="text-[11.5px] text-slate-600 mt-1.5 leading-snug">
            {d.buyer.addr.map((l, i) => (
              <p key={i}>{l}</p>
            ))}
          </div>
          {d.buyer.email && <p className="text-[11px] text-slate-500 mt-1">{d.buyer.email}</p>}
        </div>
        <div>
          <Micro>Details</Micro>
          <dl className="mt-2 space-y-1.5">
            {[
              ['Issued', fmtDate(invoice.issue_date)],
              ['Due', fmtDate(invoice.due_date)],
              invoice.terms && ['Terms', invoice.terms],
            ]
              .filter(Boolean)
              .map(([k, v]) => (
                <div key={k} className="flex items-baseline justify-between gap-3">
                  <dt className="text-[11px] text-slate-400">{k}</dt>
                  <dd className="text-[11.5px] font-medium text-slate-700 tabular-nums">{v}</dd>
                </div>
              ))}
          </dl>
        </div>
        <div
          className="rounded-xl p-4 flex flex-col justify-between"
          style={{ background: st.soft, border: `1px solid ${st.line}` }}
        >
          <div className="flex items-center justify-between">
            <Micro style={{ color: st.ink, opacity: 0.85 }}>{d.paid ? 'Amount paid' : 'Amount due'}</Micro>
            {d.dueNoteShort && (
              <span className="text-[10px] font-semibold" style={{ color: st.ink }}>
                {d.dueNoteShort}
              </span>
            )}
          </div>
          <p
            className="text-[36px] leading-none tracking-tight mt-2.5 tabular-nums"
            style={{ ...serif, fontWeight: 600, color: st.ink }}
          >
            {aud(d.paid ? d.total : d.balance)}
          </p>
          <p className="text-[10.5px] mt-2" style={{ color: st.ink, opacity: 0.8 }}>
            {d.paid ? 'No balance outstanding · GST included' : `${aud(d.total)} total · GST included`}
          </p>
        </div>
      </div>

      <div className="px-[52px]">
        <div className="grid grid-cols-[1fr_64px_104px_92px_112px] gap-3 pb-2 border-b-2 border-slate-900">
          <Micro>Description</Micro>
          <Micro style={{ textAlign: 'right' }}>Qty</Micro>
          <Micro style={{ textAlign: 'right' }}>Unit (ex)</Micro>
          <Micro style={{ textAlign: 'right' }}>GST</Micro>
          <Micro style={{ textAlign: 'right' }}>Amount (ex)</Micro>
        </div>
        {d.rows.map((r, i) => (
          <div
            key={i}
            className="grid grid-cols-[1fr_64px_104px_92px_112px] gap-3 py-1.5 items-center border-b border-slate-100"
          >
            <div className="flex items-center gap-3 min-w-0">
              <LineThumb name={r.name} className="rounded-lg w-9 h-9" />
              <div className="min-w-0">
                <p className="text-[12.5px] font-semibold tracking-tight truncate">{r.name}</p>
                {r.sku && (
                  <p className="text-[10px] text-slate-400 mt-0.5 truncate" style={mono}>
                    {r.sku}
                  </p>
                )}
              </div>
            </div>
            <p className="text-[12px] text-right tabular-nums text-slate-600">{r.qty}</p>
            <p className="text-[12px] text-right tabular-nums text-slate-600">
              {r.unit === 0 ? '—' : audPlain(r.unit)}
            </p>
            <p className="text-[12px] text-right tabular-nums text-slate-500">
              {r.amount === 0 ? '—' : audPlain(r.gst)}
            </p>
            <p className="text-[12.5px] text-right tabular-nums font-semibold" style={serif}>
              {r.amount === 0 ? 'Free' : audPlain(r.amount)}
            </p>
          </div>
        ))}
      </div>

      <div className="px-[52px] pt-3 flex justify-end">
        <div className="w-[300px]">
          {[
            ['Subtotal (ex GST)', aud(d.subtotal)],
            ['GST 10%', aud(d.gst)],
          ].map(([k, v]) => (
            <div key={k} className="flex items-baseline justify-between py-1">
              <span className="text-[11.5px] text-slate-500">{k}</span>
              <span className="text-[12.5px] tabular-nums font-medium text-slate-700">{v}</span>
            </div>
          ))}
          <div className="flex items-baseline justify-between py-2 mt-1 border-t-2 border-slate-900">
            <span className="text-[12px] font-semibold uppercase tracking-wider">Total AUD</span>
            <span className="text-[20px] tabular-nums" style={{ ...serif, fontWeight: 600 }}>
              {aud(d.total)}
            </span>
          </div>
          <div
            className="flex items-baseline justify-between py-1.5 px-3 mt-1.5 rounded-lg"
            style={{ background: st.soft }}
          >
            <span className="text-[12px] font-bold uppercase tracking-wider" style={{ color: st.ink }}>
              Balance due
            </span>
            <span className="text-[15px] tabular-nums font-bold" style={{ color: st.ink }}>
              {aud(d.balance)}
            </span>
          </div>
        </div>
      </div>

      {d.hasPay && !d.paid && (
        <div className="px-[52px] pt-3">
          <div className="rounded-xl border border-slate-200 overflow-hidden grid grid-cols-[1fr_1fr_auto]">
            <div className="p-3.5 border-r border-slate-100">
              <Micro>Bank transfer (EFT)</Micro>
              <dl className="mt-2.5 space-y-1">
                {[
                  d.pay.account && ['Account', d.pay.account],
                  d.pay.bsb && ['BSB', d.pay.bsb],
                  d.pay.acct && ['Account no.', d.pay.acct],
                  ['Reference', d.pay.ref],
                ]
                  .filter(Boolean)
                  .map(([k, v]) => (
                    <div key={k} className="flex items-baseline justify-between gap-4">
                      <dt className="text-[10.5px] text-slate-400">{k}</dt>
                      <dd
                        className="text-[11.5px] font-medium text-slate-700"
                        style={k === 'Account' ? null : mono}
                      >
                        {v}
                      </dd>
                    </div>
                  ))}
              </dl>
            </div>
            <div className="p-3.5 border-r border-slate-100">
              {d.hasBpay ? (
                <>
                  <Micro>BPAY®</Micro>
                  <dl className="mt-2.5 space-y-1">
                    {[
                      ['Biller code', d.pay.billerCode],
                      ['Ref', d.pay.ref],
                    ].map(([k, v]) => (
                      <div key={k} className="flex items-baseline justify-between gap-4">
                        <dt className="text-[10.5px] text-slate-400">{k}</dt>
                        <dd className="text-[11.5px] font-medium text-slate-700" style={mono}>
                          {v}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </>
              ) : (
                <p className="text-[10px] text-slate-400 leading-snug">
                  Please pay by the due date and quote the reference above.
                </p>
              )}
            </div>
            <div className="p-3.5 flex items-center gap-3.5">
              <div className="p-1.5 rounded-lg border border-slate-200 bg-white shrink-0">
                <PayQR url={d.payUrl} size={78} />
              </div>
              <div>
                <Micro>Scan to pay</Micro>
                <p className="text-[10px] text-slate-400 mt-2 leading-snug max-w-[120px]" style={mono}>
                  Ref {d.pay.ref}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="px-[52px] pt-4 pb-[20px] flex items-end justify-between gap-10">
        <div className="max-w-[58%]">
          {d.footer && (
            <>
              <Micro>Notes</Micro>
              <p className="text-[11px] text-slate-500 mt-1.5 leading-snug whitespace-pre-wrap">{d.footer}</p>
            </>
          )}
        </div>
        <div className="text-right shrink-0">
          {d.seller.email && <p className="text-[10.5px] text-slate-400">{d.seller.email}</p>}
          {d.seller.phone && <p className="text-[10.5px] text-slate-400">{d.seller.phone}</p>}
          <p className="text-[10px] text-slate-300 mt-2">{invoice.invoice_number} · Generated by Elvera</p>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────── 2 · CORPORATE
function TplCorporate(props) {
  const d = prep(props);
  const { invoice } = props;
  const st = statusOf(invoice);
  const BLUE = '#1d4ed8';
  const cell = 'px-4 py-2.5 text-[12px]';
  return (
    <div className="bg-white text-slate-900 flex flex-col pb-[44px]" style={{ ...sans, minHeight: '100%' }}>
      <div
        className="px-[48px] pt-[40px] pb-6 flex items-start justify-between gap-6"
        style={{ background: '#F8FAFC', borderBottom: `3px solid ${BLUE}` }}
      >
        <div className="flex items-center gap-3.5 min-w-0">
          <BrandMark seller={d.seller} size={48} />
          <div className="min-w-0">
            <h1 className="text-[20px] font-extrabold tracking-tight leading-none truncate">
              {d.seller.name}
            </h1>
            {d.seller.abn && <p className="text-[10px] text-slate-500 mt-1.5">ABN {d.seller.abn}</p>}
          </div>
        </div>
        <div className="text-right shrink-0">
          <p
            className="text-[26px] font-extrabold tracking-tight uppercase"
            style={{ color: BLUE, letterSpacing: '0.02em' }}
          >
            Tax Invoice
          </p>
          <div className="mt-2 inline-grid grid-cols-[auto_auto] gap-x-3 gap-y-0.5 text-[11px]">
            <span className="text-slate-400 text-right">Invoice</span>
            <span className="font-semibold text-slate-800" style={mono}>
              {invoice.invoice_number}
            </span>
            <span className="text-slate-400 text-right">Issued</span>
            <span className="font-medium text-slate-700">{fmtDate(invoice.issue_date)}</span>
            <span className="text-slate-400 text-right">Due</span>
            <span className="font-medium text-slate-700">{fmtDate(invoice.due_date)}</span>
          </div>
        </div>
      </div>

      <div className="px-[48px] py-6 grid grid-cols-2 gap-6">
        <div className="pr-6 border-r border-slate-100">
          <Micro style={{ color: BLUE }}>From</Micro>
          <p className="text-[14px] font-bold mt-2">{d.seller.name}</p>
          <div className="text-[11.5px] text-slate-600 mt-1 leading-snug">
            {d.seller.addr.map((l, j) => (
              <p key={j}>{l}</p>
            ))}
          </div>
          {d.seller.abn && <p className="text-[10.5px] text-slate-500 mt-1.5">ABN {d.seller.abn}</p>}
          {d.seller.email && <p className="text-[11px] text-slate-500">{d.seller.email}</p>}
        </div>
        <div>
          <Micro style={{ color: BLUE }}>Bill to</Micro>
          <p className="text-[14px] font-bold mt-2">{d.buyer.name}</p>
          <div className="text-[11.5px] text-slate-600 mt-1 leading-snug">
            {d.buyer.addr.map((l, j) => (
              <p key={j}>{l}</p>
            ))}
          </div>
          {d.buyer.email && <p className="text-[11px] text-slate-500 mt-1.5">{d.buyer.email}</p>}
        </div>
      </div>

      <div className="px-[48px]">
        <table className="w-full border-collapse" style={{ border: '1px solid #E2E8F0' }}>
          <thead>
            <tr style={{ background: '#0f172a' }}>
              {['Description', 'Qty', 'Unit (ex)', 'GST', 'Amount'].map((h, i) => (
                <th
                  key={h}
                  className={cn(
                    cell,
                    'font-semibold text-white uppercase tracking-wider text-[10px]',
                    i === 0 ? 'text-left' : i === 1 ? 'text-center' : 'text-right',
                  )}
                  style={{ width: [null, 56, 96, 84, 104][i] || undefined }}
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {d.rows.map((r, i) => (
              <tr
                key={i}
                style={{ background: i % 2 ? '#F8FAFC' : '#fff', borderBottom: '1px solid #EEF2F7' }}
              >
                <td className={cell}>
                  <span className="font-semibold">{r.name}</span>
                  {r.sku && (
                    <span className="text-slate-400 ml-2" style={mono}>
                      {r.sku}
                    </span>
                  )}
                </td>
                <td className={cn(cell, 'text-center tabular-nums text-slate-600')}>{r.qty}</td>
                <td className={cn(cell, 'text-right tabular-nums text-slate-600')}>
                  {r.unit === 0 ? '—' : audPlain(r.unit)}
                </td>
                <td className={cn(cell, 'text-right tabular-nums text-slate-500')}>
                  {r.amount === 0 ? '—' : audPlain(r.gst)}
                </td>
                <td className={cn(cell, 'text-right tabular-nums font-semibold')}>
                  {r.amount === 0 ? 'Free' : audPlain(r.amount)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="px-[48px] pt-5 flex items-start justify-between gap-8">
        <div
          className="rounded-lg px-4 py-3 mt-1"
          style={{ background: st.soft, border: `1px solid ${st.line}`, minWidth: 220 }}
        >
          <div className="flex items-center gap-2">
            <StatusStamp st={st} />
            {d.dueNoteShort && (
              <span className="text-[11px] font-semibold" style={{ color: st.ink }}>
                {d.dueNoteShort}
              </span>
            )}
          </div>
          <p className="text-[10.5px] text-slate-500 mt-2 leading-snug">
            Reference{' '}
            <span style={mono} className="text-slate-700">
              {invoice.invoice_number}
            </span>{' '}
            on all payments.{invoice.terms ? ` Terms: ${invoice.terms}.` : ''}
          </p>
        </div>
        <div className="w-[280px]">
          {[
            ['Subtotal (ex GST)', aud(d.subtotal)],
            ['GST 10%', aud(d.gst)],
          ].map(([k, v]) => (
            <div key={k} className="flex items-baseline justify-between py-1.5 border-b border-slate-100">
              <span className="text-[11.5px] text-slate-500">{k}</span>
              <span className="text-[12.5px] tabular-nums font-medium">{v}</span>
            </div>
          ))}
          <div
            className="flex items-baseline justify-between px-3 py-2.5 mt-2 rounded-md text-white"
            style={{ background: BLUE }}
          >
            <span className="text-[12px] font-bold uppercase tracking-wide">Balance due</span>
            <span className="text-[18px] font-extrabold tabular-nums">{aud(d.balance)}</span>
          </div>
        </div>
      </div>

      <div className="mt-auto" />

      {d.hasPay && !d.paid && (
        <div className="px-[48px] pt-6">
          <div
            className="rounded-lg p-5 grid grid-cols-[1fr_1fr_auto] gap-6"
            style={{ background: '#F8FAFC', border: '1px solid #E2E8F0' }}
          >
            <div>
              <Micro style={{ color: BLUE }}>Direct deposit</Micro>
              <dl className="mt-2 space-y-1">
                {[
                  d.pay.account && ['Account', d.pay.account],
                  d.pay.bsb && ['BSB', d.pay.bsb],
                  d.pay.acct && ['Account no.', d.pay.acct],
                ]
                  .filter(Boolean)
                  .map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-3">
                      <dt className="text-[10.5px] text-slate-400">{k}</dt>
                      <dd
                        className="text-[11px] font-medium text-slate-700"
                        style={k === 'Account' ? null : mono}
                      >
                        {v}
                      </dd>
                    </div>
                  ))}
              </dl>
            </div>
            <div>
              {d.hasBpay && (
                <>
                  <Micro style={{ color: BLUE }}>BPAY®</Micro>
                  <dl className="mt-2 space-y-1">
                    {[
                      ['Biller code', d.pay.billerCode],
                      ['Reference', d.pay.ref],
                    ].map(([k, v]) => (
                      <div key={k} className="flex justify-between gap-3">
                        <dt className="text-[10.5px] text-slate-400">{k}</dt>
                        <dd className="text-[11px] font-medium text-slate-700" style={mono}>
                          {v}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </>
              )}
              <p className="text-[10px] text-slate-400 mt-2 leading-snug">
                This document is a valid tax invoice for GST purposes.
              </p>
            </div>
            <div className="flex items-center gap-3 pl-6 border-l border-slate-200">
              <div className="p-1 rounded border border-slate-200 bg-white">
                <PayQR url={d.payUrl} size={64} fg={BLUE} />
              </div>
              <div>
                <Micro style={{ color: BLUE }}>Pay online</Micro>
                <p className="text-[10px] text-slate-500 mt-1.5 leading-snug" style={mono}>
                  Ref {d.pay.ref}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────── 3 · MINIMAL
function TplMinimal(props) {
  const d = prep(props);
  const { invoice } = props;
  const st = statusOf(invoice);
  const row = 'grid grid-cols-[1fr_50px_96px_104px] gap-4';
  return (
    <div className="bg-white text-slate-900 flex flex-col pb-[44px]" style={{ ...sans, minHeight: '100%' }}>
      <div className="px-[64px] pt-[50px]">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-[11px] tracking-[0.35em] uppercase text-slate-900 font-semibold">
              {d.seller.name}
            </p>
            <p className="text-[10px] tracking-[0.2em] uppercase text-slate-400 mt-2" style={mono}>
              Tax Invoice
            </p>
          </div>
          <div className="text-right" style={mono}>
            <p className="text-[11px] text-slate-900">{invoice.invoice_number}</p>
            <p className="text-[10px] text-slate-400 mt-1">{fmtDate(invoice.issue_date)}</p>
          </div>
        </div>
        <div className="mt-8 flex items-end justify-between">
          <div>
            <p className="text-[10px] tracking-[0.2em] uppercase text-slate-400">
              {d.paid ? 'Paid' : 'Amount due'}
            </p>
            <p
              className="text-[56px] leading-[0.95] tracking-tight font-light tabular-nums mt-2"
              style={serif}
            >
              {aud(d.paid ? d.total : d.balance)}
            </p>
          </div>
          <div className="text-right pb-2">
            <p className="text-[10px] uppercase tracking-[0.18em]" style={{ color: st.ink }}>
              {st.short}
            </p>
            {d.dueNoteShort && <p className="text-[10px] text-slate-400 mt-1">{d.dueNoteShort}</p>}
            <p className="text-[10px] text-slate-400">Due {fmtDate(invoice.due_date)}</p>
          </div>
        </div>
      </div>

      <div className="mx-[64px] mt-8 border-t border-slate-900" />

      <div className="px-[64px] py-6 grid grid-cols-2 gap-16">
        <div>
          <p className="text-[9.5px] tracking-[0.2em] uppercase text-slate-400">From</p>
          <p className="text-[13px] font-semibold mt-2.5">{d.seller.name}</p>
          <div className="text-[11px] text-slate-500 mt-1 leading-relaxed">
            {d.seller.addr.map((l, j) => (
              <p key={j}>{l}</p>
            ))}
          </div>
          {d.seller.abn && (
            <p className="text-[10px] text-slate-400 mt-2" style={mono}>
              ABN {d.seller.abn}
            </p>
          )}
        </div>
        <div>
          <p className="text-[9.5px] tracking-[0.2em] uppercase text-slate-400">To</p>
          <p className="text-[13px] font-semibold mt-2.5">{d.buyer.name}</p>
          <div className="text-[11px] text-slate-500 mt-1 leading-relaxed">
            {d.buyer.addr.map((l, j) => (
              <p key={j}>{l}</p>
            ))}
          </div>
          {d.buyer.email && <p className="text-[10px] text-slate-400 mt-2">{d.buyer.email}</p>}
        </div>
      </div>

      <div className="px-[64px]">
        <div className={cn(row, 'pb-2.5 border-b border-slate-300')}>
          <span className="text-[9.5px] tracking-[0.2em] uppercase text-slate-400">Item</span>
          <span className="text-[9.5px] tracking-[0.2em] uppercase text-slate-400 text-right">Qty</span>
          <span className="text-[9.5px] tracking-[0.2em] uppercase text-slate-400 text-right">Unit</span>
          <span className="text-[9.5px] tracking-[0.2em] uppercase text-slate-400 text-right">Amount</span>
        </div>
        {d.rows.map((r, i) => (
          <div key={i} className={cn(row, 'py-3 items-baseline border-b border-slate-100')}>
            <div>
              <p className="text-[12.5px] font-medium">{r.name}</p>
              {r.sku && (
                <p className="text-[10px] text-slate-400 mt-0.5" style={mono}>
                  {r.sku}
                </p>
              )}
            </div>
            <p className="text-[12px] text-right tabular-nums text-slate-500">{r.qty}</p>
            <p className="text-[12px] text-right tabular-nums text-slate-500">
              {r.unit === 0 ? '—' : audPlain(r.unit)}
            </p>
            <p className="text-[12.5px] text-right tabular-nums">
              {r.amount === 0 ? 'Free' : audPlain(r.amount)}
            </p>
          </div>
        ))}
      </div>

      <div className="px-[64px] pt-6 flex justify-end">
        <div className="w-[260px] space-y-2">
          <div className="flex justify-between">
            <span className="text-[11px] text-slate-400">Subtotal (ex GST)</span>
            <span className="text-[12px] tabular-nums">{aud(d.subtotal)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[11px] text-slate-400">GST 10%</span>
            <span className="text-[12px] tabular-nums">{aud(d.gst)}</span>
          </div>
          <div className="flex justify-between pt-3 mt-1 border-t border-slate-900">
            <span className="text-[12px] font-semibold uppercase tracking-wider">Total</span>
            <span className="text-[16px] tabular-nums font-semibold" style={serif}>
              {aud(d.total)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[11px]" style={{ color: st.ink }}>
              Balance due
            </span>
            <span className="text-[12px] tabular-nums font-semibold" style={{ color: st.ink }}>
              {aud(d.balance)}
            </span>
          </div>
        </div>
      </div>

      <div className="mt-auto" />

      {d.hasPay && (
        <div className="px-[64px] pt-6">
          <div className="border-t border-slate-200 pt-5 flex items-end justify-between gap-10">
            <div className="grid grid-cols-2 gap-x-10 gap-y-1.5">
              {[
                d.pay.account && ['Bank', d.pay.account],
                d.pay.bsb && ['BSB', d.pay.bsb],
                d.pay.acct && ['Account', d.pay.acct],
                d.hasBpay && ['BPAY', d.pay.billerCode],
              ]
                .filter(Boolean)
                .map(([k, v]) => (
                  <div key={k}>
                    <p className="text-[9px] tracking-[0.18em] uppercase text-slate-400">{k}</p>
                    <p className="text-[11px] text-slate-700 mt-0.5" style={k === 'Bank' ? null : mono}>
                      {v}
                    </p>
                  </div>
                ))}
              <div className="col-span-2 mt-1">
                <p className="text-[10px] text-slate-400 leading-snug">
                  Reference {invoice.invoice_number} on payment.{d.seller.email ? ` ${d.seller.email}` : ''}
                  {d.seller.phone ? ` · ${d.seller.phone}` : ''}
                </p>
              </div>
            </div>
            <div className="text-center shrink-0">
              <PayQR url={d.payUrl} size={72} />
              <p className="text-[8.5px] tracking-[0.15em] uppercase text-slate-400 mt-2">Scan to pay</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────── 4 · BOLD
function TplBold(props) {
  const d = prep(props);
  const { invoice } = props;
  const st = statusOf(invoice);
  return (
    <div className="bg-white text-slate-900 flex flex-col pb-[44px]" style={{ ...sans, minHeight: '100%' }}>
      <div className="px-[48px] pt-[40px] pb-7 text-white" style={{ background: '#0f172a' }}>
        <div className="flex items-start justify-between gap-6">
          <div className="flex items-center gap-3 min-w-0">
            <BrandMark seller={d.seller} size={40} dark={false} />
            <div className="min-w-0">
              <p className="text-[16px] font-extrabold tracking-tight leading-none truncate">
                {d.seller.name}
              </p>
              {d.seller.abn && <p className="text-[10.5px] text-slate-400 mt-1">ABN {d.seller.abn}</p>}
            </div>
          </div>
          <span
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-[0.14em] shrink-0"
            style={{ background: st.ink, color: '#fff' }}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-white/90" />
            {st.short}
          </span>
        </div>
        <div className="mt-7 flex items-end justify-between gap-6">
          <div>
            <p className="text-[10px] tracking-[0.2em] uppercase text-slate-400">
              {d.paid ? 'Amount paid' : 'Amount due'}
            </p>
            <p className="text-[52px] leading-[0.9] font-extrabold tracking-tight tabular-nums mt-1.5">
              {aud(d.paid ? d.total : d.balance)}
            </p>
            <p className="text-[11px] text-slate-400 mt-2">
              {d.dueNoteShort ? `${d.dueNoteShort} · ` : ''}GST included
            </p>
          </div>
          <div className="text-right text-[11px] leading-relaxed shrink-0">
            <p className="text-slate-400">
              Invoice{' '}
              <span className="text-white font-semibold" style={mono}>
                {invoice.invoice_number}
              </span>
            </p>
            <p className="text-slate-400">
              Issued <span className="text-white">{fmtDate(invoice.issue_date)}</span>
            </p>
            <p className="text-slate-400">
              Due <span className="text-white">{fmtDate(invoice.due_date)}</span>
            </p>
            {invoice.terms && (
              <p className="text-slate-400">
                Terms <span className="text-white">{invoice.terms}</span>
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="px-[48px] py-6 grid grid-cols-2 gap-6">
        <div className="rounded-xl p-4" style={{ background: '#F8FAFC' }}>
          <Micro>Billed to</Micro>
          <p className="text-[14px] font-bold mt-1.5">{d.buyer.name}</p>
          {d.buyer.addr.length > 0 && (
            <p className="text-[11.5px] text-slate-600 mt-1 leading-snug">{d.buyer.addr.join(', ')}</p>
          )}
          {d.buyer.email && <p className="text-[11px] text-slate-500 mt-0.5">{d.buyer.email}</p>}
        </div>
        <div className="rounded-xl p-4" style={{ background: '#F8FAFC' }}>
          <Micro>Remit to</Micro>
          <p className="text-[14px] font-bold mt-1.5">{d.seller.name}</p>
          {d.seller.addr.length > 0 && (
            <p className="text-[11.5px] text-slate-600 mt-1 leading-snug">{d.seller.addr.join(', ')}</p>
          )}
          {(d.seller.email || d.seller.phone) && (
            <p className="text-[11px] text-slate-500 mt-0.5">
              {[d.seller.email, d.seller.phone].filter(Boolean).join(' · ')}
            </p>
          )}
        </div>
      </div>

      <div className="px-[48px]">
        <div className="grid grid-cols-[1fr_50px_96px_84px_104px] gap-3 px-4 pb-2">
          <Micro>Description</Micro>
          <Micro style={{ textAlign: 'right' }}>Qty</Micro>
          <Micro style={{ textAlign: 'right' }}>Unit</Micro>
          <Micro style={{ textAlign: 'right' }}>GST</Micro>
          <Micro style={{ textAlign: 'right' }}>Amount</Micro>
        </div>
        <div className="space-y-1.5">
          {d.rows.map((r, i) => (
            <div
              key={i}
              className="grid grid-cols-[1fr_50px_96px_84px_104px] gap-3 items-center rounded-xl px-4 py-2"
              style={{ background: '#F8FAFC' }}
            >
              <div className="flex items-center gap-3 min-w-0">
                <LineThumb name={r.name} className="rounded-lg w-8 h-8" />
                <div className="min-w-0">
                  <p className="text-[12.5px] font-semibold truncate">{r.name}</p>
                  {r.sku && (
                    <p className="text-[10px] text-slate-400 truncate" style={mono}>
                      {r.sku}
                    </p>
                  )}
                </div>
              </div>
              <p className="text-[12px] text-right tabular-nums text-slate-600">{r.qty}</p>
              <p className="text-[12px] text-right tabular-nums text-slate-600">
                {r.unit === 0 ? '—' : audPlain(r.unit)}
              </p>
              <p className="text-[12px] text-right tabular-nums text-slate-500">
                {r.amount === 0 ? '—' : audPlain(r.gst)}
              </p>
              <p className="text-[12.5px] text-right tabular-nums font-bold">
                {r.amount === 0 ? 'Free' : audPlain(r.amount)}
              </p>
            </div>
          ))}
        </div>
      </div>

      <div className="px-[48px] pt-5 flex justify-end">
        <div className="w-[280px]">
          {[
            ['Subtotal (ex GST)', aud(d.subtotal)],
            ['GST 10%', aud(d.gst)],
          ].map(([k, v]) => (
            <div key={k} className="flex justify-between py-1">
              <span className="text-[11.5px] text-slate-500">{k}</span>
              <span className="text-[12.5px] tabular-nums font-medium">{v}</span>
            </div>
          ))}
          <div
            className="flex items-center justify-between px-4 py-3 mt-2 rounded-xl text-white"
            style={{ background: '#0f172a' }}
          >
            <span className="text-[12px] font-bold uppercase tracking-wide">Balance due</span>
            <span className="text-[19px] font-extrabold tabular-nums">{aud(d.balance)}</span>
          </div>
        </div>
      </div>

      <div className="mt-auto" />

      {d.hasPay && !d.paid && (
        <div className="px-[48px] pt-6">
          <div
            className="rounded-2xl p-5 flex items-center justify-between gap-6"
            style={{ background: st.soft, border: `1px solid ${st.line}` }}
          >
            <div className="grid grid-cols-2 gap-x-8 gap-y-1 flex-1">
              {d.hasEft && (
                <div>
                  <Micro style={{ color: st.ink }}>Bank transfer</Micro>
                  <p className="text-[11.5px] text-slate-700 mt-1.5" style={mono}>
                    {[d.pay.bsb && `BSB ${d.pay.bsb}`, d.pay.acct].filter(Boolean).join(' · ')}
                  </p>
                  <p className="text-[10.5px] text-slate-500" style={mono}>
                    Ref {d.pay.ref}
                  </p>
                </div>
              )}
              {d.hasBpay && (
                <div>
                  <Micro style={{ color: st.ink }}>BPAY®</Micro>
                  <p className="text-[11.5px] text-slate-700 mt-1.5" style={mono}>
                    Biller {d.pay.billerCode}
                  </p>
                  <p className="text-[10.5px] text-slate-500" style={mono}>
                    Ref {d.pay.ref}
                  </p>
                </div>
              )}
            </div>
            <div className="flex items-center gap-3 pl-6 border-l" style={{ borderColor: st.line }}>
              <div className="p-1.5 rounded-lg bg-white border border-slate-200">
                <PayQR url={d.payUrl} size={68} fg={st.ink} />
              </div>
              <div>
                <Micro style={{ color: st.ink }}>Scan to pay</Micro>
                <p className="text-[10px] text-slate-500 mt-1.5 leading-snug max-w-[120px]" style={mono}>
                  Ref {d.pay.ref}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────── 5 · SIDEBAR
function TplSidebar(props) {
  const d = prep(props);
  const { invoice } = props;
  const st = statusOf(invoice);
  return (
    <div
      className="bg-white text-slate-900 grid"
      style={{ ...sans, gridTemplateColumns: '248px 1fr', minHeight: '100%' }}
    >
      <aside className="text-white px-7 py-[44px] flex flex-col" style={{ background: '#0f172a' }}>
        <div className="flex items-center gap-2.5">
          <BrandMark seller={d.seller} size={36} dark={false} />
          <p className="text-[14px] font-bold tracking-tight leading-tight">{d.seller.name}</p>
        </div>
        {d.seller.addr.length > 0 && (
          <div className="mt-5 space-y-0.5 text-[10.5px] text-slate-400 leading-relaxed">
            {d.seller.addr.map((l, i) => (
              <p key={i}>{l}</p>
            ))}
          </div>
        )}
        {d.seller.abn && (
          <p className="text-[10.5px] text-slate-400 mt-1.5" style={mono}>
            ABN {d.seller.abn}
          </p>
        )}

        <div className="mt-7 pt-6 border-t border-white/10">
          <p className="text-[9px] tracking-[0.2em] uppercase text-slate-500">Billed to</p>
          <p className="text-[13px] font-semibold mt-2">{d.buyer.name}</p>
          <div className="text-[10.5px] text-slate-400 mt-1 leading-relaxed">
            {d.buyer.addr.map((l, i) => (
              <p key={i}>{l}</p>
            ))}
          </div>
          {d.buyer.email && <p className="text-[10px] text-slate-500 mt-1.5">{d.buyer.email}</p>}
        </div>

        {d.hasPay && (
          <div className="mt-7 pt-6 border-t border-white/10">
            <p className="text-[9px] tracking-[0.2em] uppercase text-slate-500">Payment</p>
            <dl className="mt-2 space-y-1 text-[10.5px]">
              {[
                d.pay.bsb && ['BSB', d.pay.bsb],
                d.pay.acct && ['Account', d.pay.acct],
                d.hasBpay && ['BPAY', d.pay.billerCode],
                ['Ref', d.pay.ref],
              ]
                .filter(Boolean)
                .map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-2">
                    <dt className="text-slate-500">{k}</dt>
                    <dd className="text-slate-200" style={mono}>
                      {v}
                    </dd>
                  </div>
                ))}
            </dl>
          </div>
        )}

        <div className="mt-auto pt-7 flex items-center gap-3">
          <div className="p-1.5 rounded-lg bg-white">
            <PayQR url={d.payUrl} size={62} />
          </div>
          <div>
            <p className="text-[9px] tracking-[0.18em] uppercase text-slate-500">Scan to pay</p>
            <p className="text-[9.5px] text-slate-400 mt-1 leading-snug" style={mono}>
              Ref {d.pay.ref}
            </p>
          </div>
        </div>
      </aside>

      <main className="px-9 py-[44px] flex flex-col">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-[30px] font-extrabold tracking-tight leading-none">Tax Invoice</h1>
            <p className="text-[11px] text-slate-400 mt-2" style={mono}>
              {invoice.invoice_number}
            </p>
          </div>
          <StatusStamp st={st} />
        </div>

        <div className="grid grid-cols-3 gap-3 mt-6">
          {[
            ['Issued', fmtDate(invoice.issue_date)],
            ['Due', fmtDate(invoice.due_date)],
            ['Terms', invoice.terms || '—'],
          ].map(([k, v]) => (
            <div key={k} className="rounded-lg px-3 py-2.5" style={{ background: '#F8FAFC' }}>
              <p className="text-[9.5px] tracking-[0.15em] uppercase text-slate-400">{k}</p>
              <p className="text-[12.5px] font-semibold mt-1">{v}</p>
            </div>
          ))}
        </div>

        <div className="mt-7">
          <div className="grid grid-cols-[1fr_44px_92px_96px] gap-2.5 pb-2 border-b-2 border-slate-900">
            <Micro>Description</Micro>
            <Micro style={{ textAlign: 'right' }}>Qty</Micro>
            <Micro style={{ textAlign: 'right' }}>Unit</Micro>
            <Micro style={{ textAlign: 'right' }}>Amount</Micro>
          </div>
          {d.rows.map((r, i) => (
            <div
              key={i}
              className="grid grid-cols-[1fr_44px_92px_96px] gap-2.5 py-2 items-center border-b border-slate-100"
            >
              <div className="min-w-0">
                <p className="text-[12px] font-semibold truncate">{r.name}</p>
                {r.sku && (
                  <p className="text-[10px] text-slate-400 truncate" style={mono}>
                    {r.sku}
                  </p>
                )}
              </div>
              <p className="text-[11.5px] text-right tabular-nums text-slate-600">{r.qty}</p>
              <p className="text-[11.5px] text-right tabular-nums text-slate-600">
                {r.unit === 0 ? '—' : audPlain(r.unit)}
              </p>
              <p className="text-[12px] text-right tabular-nums font-semibold">
                {r.amount === 0 ? 'Free' : audPlain(r.amount)}
              </p>
            </div>
          ))}
        </div>

        <div className="flex justify-end mt-5">
          <div className="w-[240px]">
            <div className="flex justify-between py-1">
              <span className="text-[11.5px] text-slate-500">Subtotal (ex GST)</span>
              <span className="text-[12px] tabular-nums font-medium">{aud(d.subtotal)}</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-[11.5px] text-slate-500">GST 10%</span>
              <span className="text-[12px] tabular-nums font-medium">{aud(d.gst)}</span>
            </div>
            <div className="flex justify-between py-2 mt-1 border-t-2 border-slate-900">
              <span className="text-[12px] font-bold uppercase tracking-wide">Total</span>
              <span className="text-[17px] font-extrabold tabular-nums">{aud(d.total)}</span>
            </div>
            <div
              className="flex items-center justify-between px-3 py-2 mt-1.5 rounded-lg"
              style={{ background: st.soft }}
            >
              <span className="text-[11.5px] font-bold uppercase tracking-wide" style={{ color: st.ink }}>
                Balance due
              </span>
              <span className="text-[14px] font-extrabold tabular-nums" style={{ color: st.ink }}>
                {aud(d.balance)}
              </span>
            </div>
          </div>
        </div>

        <div className="mt-auto pt-6">
          {d.dueNoteShort && (
            <p className="text-[11px] font-semibold" style={{ color: st.ink }}>
              {d.dueNoteShort}
            </p>
          )}
          <p className="text-[10.5px] text-slate-400 mt-1.5 leading-snug whitespace-pre-wrap">
            {d.footer ||
              `Please include reference ${invoice.invoice_number} with payment. This is a valid tax invoice for GST purposes.`}
          </p>
        </div>
      </main>
    </div>
  );
}

// ─────────────────────────────────────────────────────────── 6 · PREMIUM
function TplPremium(props) {
  const d = prep(props);
  const { invoice } = props;
  const st = statusOf(invoice);
  const PAPER = '#FBF8F2',
    INK = '#2A2520',
    LINE = '#E4DCCD';
  return (
    <div
      className="flex flex-col items-center px-[72px] py-[30px]"
      style={{ ...sans, background: PAPER, color: INK, minHeight: '100%' }}
    >
      <div
        className="w-12 h-12 rounded-full flex items-center justify-center"
        style={{ border: `1.5px solid ${INK}` }}
      >
        <Mark size={22} stroke={INK} sw={1.6} />
      </div>
      <h1 className="text-[24px] tracking-[0.06em] mt-4 text-center" style={{ ...serif, fontWeight: 500 }}>
        {d.seller.name}
      </h1>
      <div className="w-10 h-px mt-5" style={{ background: LINE }} />

      <p className="text-[11px] tracking-[0.3em] uppercase mt-5" style={{ color: '#9C8F7A' }}>
        Tax Invoice
      </p>
      <p className="text-[12px] mt-1.5" style={mono}>
        {invoice.invoice_number}
      </p>

      <div className="w-full grid grid-cols-2 gap-8 mt-6" style={{ maxWidth: 520 }}>
        <div className="text-right pr-8" style={{ borderRight: `1px solid ${LINE}` }}>
          <p className="text-[9.5px] tracking-[0.2em] uppercase" style={{ color: '#9C8F7A' }}>
            From
          </p>
          <p className="text-[13px] font-semibold mt-2" style={serif}>
            {d.seller.name}
          </p>
          <div className="text-[10.5px] mt-1 leading-relaxed" style={{ color: '#7A6F5C' }}>
            {d.seller.addr.map((l, j) => (
              <p key={j}>{l}</p>
            ))}
          </div>
          {d.seller.abn && (
            <p className="text-[9.5px] mt-1.5" style={{ ...mono, color: '#9C8F7A' }}>
              ABN {d.seller.abn}
            </p>
          )}
        </div>
        <div className="text-left pl-8">
          <p className="text-[9.5px] tracking-[0.2em] uppercase" style={{ color: '#9C8F7A' }}>
            Billed to
          </p>
          <p className="text-[13px] font-semibold mt-2" style={serif}>
            {d.buyer.name}
          </p>
          <div className="text-[10.5px] mt-1 leading-relaxed" style={{ color: '#7A6F5C' }}>
            {d.buyer.addr.map((l, j) => (
              <p key={j}>{l}</p>
            ))}
          </div>
          <p className="text-[9.5px] mt-1.5" style={{ ...mono, color: '#9C8F7A' }}>
            Due {fmtDate(invoice.due_date)}
          </p>
        </div>
      </div>

      <div className="w-full mt-6" style={{ maxWidth: 560 }}>
        <div
          className="flex items-center justify-between pb-2.5"
          style={{ borderBottom: `1.5px solid ${INK}` }}
        >
          <span className="text-[9.5px] tracking-[0.2em] uppercase" style={{ color: '#9C8F7A' }}>
            Description
          </span>
          <div className="flex gap-8">
            <span
              className="text-[9.5px] tracking-[0.2em] uppercase w-12 text-right"
              style={{ color: '#9C8F7A' }}
            >
              Qty
            </span>
            <span
              className="text-[9.5px] tracking-[0.2em] uppercase w-24 text-right"
              style={{ color: '#9C8F7A' }}
            >
              Amount
            </span>
          </div>
        </div>
        {d.rows.map((r, i) => (
          <div
            key={i}
            className="flex items-center justify-between py-2.5"
            style={{ borderBottom: `1px solid ${LINE}` }}
          >
            <div>
              <p className="text-[12.5px] font-medium" style={serif}>
                {r.name}
              </p>
              {r.sku && (
                <p className="text-[9.5px] mt-0.5" style={{ ...mono, color: '#9C8F7A' }}>
                  {r.sku}
                </p>
              )}
            </div>
            <div className="flex gap-8 items-baseline">
              <span className="text-[12px] tabular-nums w-12 text-right" style={{ color: '#7A6F5C' }}>
                {r.qty}
              </span>
              <span className="text-[12.5px] tabular-nums w-24 text-right" style={serif}>
                {r.amount === 0 ? 'Complimentary' : audPlain(r.amount)}
              </span>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-6 w-full flex flex-col items-center" style={{ maxWidth: 560 }}>
        <div className="w-[240px] space-y-1.5">
          <div className="flex justify-between">
            <span className="text-[11px]" style={{ color: '#7A6F5C' }}>
              Subtotal (ex GST)
            </span>
            <span className="text-[12px] tabular-nums">{audPlain(d.subtotal)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[11px]" style={{ color: '#7A6F5C' }}>
              GST 10%
            </span>
            <span className="text-[12px] tabular-nums">{audPlain(d.gst)}</span>
          </div>
        </div>
        <div className="w-10 h-px my-4" style={{ background: LINE }} />
        <p className="text-[10px] tracking-[0.25em] uppercase" style={{ color: '#9C8F7A' }}>
          {d.paid ? 'Paid in full' : 'Amount due'}
        </p>
        <p
          className="text-[40px] leading-none tracking-tight mt-2 tabular-nums"
          style={{ ...serif, fontWeight: 500 }}
        >
          {aud(d.paid ? d.total : d.balance)}
        </p>
        <div
          className="mt-4 inline-flex items-center gap-2 rounded-full px-4 py-1.5"
          style={{ border: `1px solid ${st.line}`, background: st.soft }}
        >
          <span className="w-1.5 h-1.5 rounded-full" style={{ background: st.ink }} />
          <span className="text-[10px] font-bold uppercase tracking-[0.18em]" style={{ color: st.ink }}>
            {st.short}
          </span>
          {d.dueNoteShort && (
            <span className="text-[10px]" style={{ color: st.ink }}>
              · {d.dueNoteShort}
            </span>
          )}
        </div>
      </div>

      <div className="mt-auto w-full flex items-end justify-between gap-8 pt-6" style={{ maxWidth: 560 }}>
        <div>
          {d.hasPay && (
            <>
              <p className="text-[9.5px] tracking-[0.2em] uppercase" style={{ color: '#9C8F7A' }}>
                Payment
              </p>
              {d.pay.account && (
                <p className="text-[11px] mt-2" style={{ color: '#7A6F5C' }}>
                  {d.pay.account}
                </p>
              )}
              {d.hasEft && (
                <p className="text-[11px]" style={{ ...mono, color: INK }}>
                  {[d.pay.bsb && `BSB ${d.pay.bsb}`, d.pay.acct].filter(Boolean).join(' · ')}
                </p>
              )}
              {d.hasBpay && (
                <p className="text-[11px]" style={{ ...mono, color: INK }}>
                  BPAY {d.pay.billerCode}
                </p>
              )}
            </>
          )}
          {d.footer && (
            <p
              className="text-[10px] mt-2 italic leading-snug max-w-[260px]"
              style={{ ...serif, color: '#9C8F7A' }}
            >
              {d.footer}
            </p>
          )}
        </div>
        <div className="text-center shrink-0">
          <div className="p-1.5 rounded-lg bg-white" style={{ border: `1px solid ${LINE}` }}>
            <PayQR url={d.payUrl} size={66} fg={INK} />
          </div>
          <p className="text-[8.5px] tracking-[0.15em] uppercase mt-2" style={{ color: '#9C8F7A' }}>
            Scan to pay
          </p>
        </div>
      </div>
    </div>
  );
}

const TEMPLATE_COMPONENTS = {
  editorial: TplEditorial,
  corporate: TplCorporate,
  minimal: TplMinimal,
  bold: TplBold,
  sidebar: TplSidebar,
  premium: TplPremium,
};

/** Render an invoice in the chosen design. */
export function InvoiceTemplate({ template, ...props }) {
  const T = TEMPLATE_COMPONENTS[template] || TplEditorial;
  return <T {...props} />;
}

// Sample data for previews (settings gallery) — realistic AU wholesale invoice.
export const SAMPLE_INVOICE = {
  invoice_number: 'INV-0042',
  status: 'sent',
  issue_date: '2026-06-15',
  due_date: '2026-07-15',
  terms: 'Net 30',
  customer_name: 'Atlas Coffee Co.',
  customer_email: 'accounts@atlascoffee.com.au',
  customer_address: 'Shop 2, 188 Crown Street\nSurry Hills NSW 2010',
  subtotal: 1045,
  gst_total: 104.5,
  total: 1149.5,
  paid_amount: 0,
  notes: '',
  items: [
    {
      id: 's1',
      description: 'House Blend — 1kg',
      sku: 'EB-HB-1K',
      quantity: 20,
      rate: 34,
      amount: 680,
      gst_status: 'gst',
      gst_amount: 68,
    },
    {
      id: 's2',
      description: 'Single Origin Ethiopia — 1kg',
      sku: 'EB-ET-1K',
      quantity: 5,
      rate: 42,
      amount: 210,
      gst_status: 'gst',
      gst_amount: 21,
    },
    {
      id: 's3',
      description: 'Refrigerated freight — NSW metro',
      sku: null,
      quantity: 1,
      rate: 45,
      amount: 45,
      gst_status: 'gst',
      gst_amount: 4.5,
    },
    {
      id: 's4',
      description: 'Cold brew bottles — case of 12',
      sku: 'OM-C12',
      quantity: 8,
      rate: 13.75,
      amount: 110,
      gst_status: 'gst',
      gst_amount: 11,
    },
  ],
};

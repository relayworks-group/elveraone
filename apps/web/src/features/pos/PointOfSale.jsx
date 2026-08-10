import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { PageShell } from '@/components/ui/page-shell';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { I } from '@/components/ui/icon';
import { cn } from '@/lib/cn';
import { fmt } from '@/lib/fmt';
import { useAuth } from '@/lib/auth';
import { useProducts } from '@/lib/queries/product';
import { useCreatePosSale } from '@/lib/queries/pos';
import { SalesTab } from './PosSales';

const GST_DIVISOR = 11; // GST is 1/11th of a GST-inclusive amount.
// Real products have no swatch colour, so derive a stable one from the name —
// the till reads as the colourful grid in the design.
const PALETTE = [
  '#3d2415',
  '#1a3d2c',
  '#6b3a1a',
  '#4a6b3a',
  '#7a5a3a',
  '#2d4a5a',
  '#5a3a5a',
  '#b5613c',
  '#8b5a2b',
];
function productColor(p) {
  let h = 0;
  for (const ch of p.name || '') h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return PALETTE[h % PALETTE.length];
}
function unitPrice(p) {
  const price = Number(p.price) || 0;
  const sale = p.sale_price != null ? Number(p.sale_price) : null;
  return sale != null && sale > 0 && sale < price ? sale : price;
}

function ProductTile({ product, onAdd }) {
  const price = unitPrice(product);
  const onSale = price < (Number(product.price) || 0);
  const tracked = product.track_inventory;
  const stock = Number(product.stock_quantity) || 0;
  const out = tracked && stock <= 0;
  return (
    <button
      type="button"
      disabled={out}
      onClick={() => onAdd(product)}
      className={cn(
        'relative aspect-square rounded-xl overflow-hidden border border-black/5 text-left group transition-transform',
        out ? 'opacity-40 cursor-not-allowed' : 'hover:-translate-y-0.5 active:scale-[0.97]',
      )}
      style={{ background: product.image_url ? undefined : productColor(product) }}
    >
      {product.image_url && (
        <img src={product.image_url} alt="" className="absolute inset-0 w-full h-full object-cover" />
      )}
      <div
        className="absolute inset-0"
        style={{ background: 'linear-gradient(160deg, rgba(255,255,255,.14), transparent 50%)' }}
      />
      {onSale && (
        <span className="absolute top-2 left-2 text-[9px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded bg-red-500 text-white">
          Sale
        </span>
      )}
      {tracked && stock > 0 && stock < 6 && (
        <span className="absolute top-2 right-2 text-[9px] font-mono px-1.5 py-0.5 rounded bg-amber-400 text-amber-950">
          {stock} left
        </span>
      )}
      {out && (
        <span className="absolute top-2 right-2 text-[9px] font-mono px-1.5 py-0.5 rounded bg-slate-900 text-white">
          Sold out
        </span>
      )}
      <div className="absolute inset-x-0 bottom-0 p-2.5 bg-gradient-to-t from-black/85 via-black/45 to-transparent text-white">
        <p className="text-[12px] font-semibold leading-tight line-clamp-2">{product.name}</p>
        <div className="flex items-baseline gap-1.5 mt-0.5">
          <span className="text-[13px] font-bold font-mono">{fmt.moneyFull(price)}</span>
          {onSale && (
            <span className="text-[10px] font-mono line-through opacity-70">
              {fmt.moneyFull(Number(product.price))}
            </span>
          )}
        </div>
      </div>
    </button>
  );
}

function QtyStepper({ qty, onDec, onInc }) {
  return (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        onClick={onDec}
        className="w-6 h-6 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center"
      >
        <I.minus size={12} />
      </button>
      <span className="w-6 text-center text-sm font-semibold tabular-nums">{qty}</span>
      <button
        type="button"
        onClick={onInc}
        className="w-6 h-6 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center"
      >
        <I.plus size={12} />
      </button>
    </div>
  );
}

function CartLine({ line, onDec, onInc, onRemove }) {
  return (
    <div className="flex items-center gap-2.5 py-2.5 border-b border-slate-100 last:border-0 group">
      <div
        className="w-9 h-9 rounded-lg shrink-0 border border-black/5 overflow-hidden flex items-center justify-center text-white/80"
        style={{ background: line.image ? '#e2e8f0' : line.color || '#334155' }}
      >
        {line.image ? (
          <img src={line.image} alt="" className="w-full h-full object-cover" />
        ) : (
          <I.pkg size={15} />
        )}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-[13px] font-medium text-slate-900 leading-tight truncate">{line.name}</p>
        <p className="text-[11px] text-slate-400 font-mono">{fmt.moneyFull(line.unit_price)} ea</p>
      </div>
      <QtyStepper qty={line.qty} onDec={onDec} onInc={onInc} />
      <span className="w-16 text-right text-[13px] font-semibold text-slate-900 font-mono tabular-nums">
        {fmt.moneyFull(line.unit_price * line.qty)}
      </span>
      <button
        type="button"
        onClick={onRemove}
        className="text-slate-300 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"
      >
        <I.close size={14} />
      </button>
    </div>
  );
}

function CustomItemModal({ open, onClose, onAdd }) {
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  if (!open) return null;
  const valid = name.trim() && Number(amount) > 0;
  const submit = () => {
    if (!valid) return;
    onAdd({ name: name.trim(), unit_price: Math.round(Number(amount) * 100) / 100 });
    setName('');
    setAmount('');
    onClose();
  };
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center px-4">
      <div className="absolute inset-0 bg-slate-950/40" onClick={onClose} />
      <div className="relative w-full max-w-sm bg-white rounded-2xl shadow-2xl border border-slate-200 p-5">
        <p className="text-sm font-bold text-slate-900">Custom item</p>
        <p className="text-[12px] text-slate-500 mt-0.5 mb-3">
          Ring up a one-off item that isn’t in your catalogue — e.g. a coffee. You set the price; it doesn’t
          touch stock.
        </p>
        <div className="space-y-3">
          <Input
            placeholder="Item name (e.g. Flat White)"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoFocus
          />
          <Input
            type="number"
            min="0"
            step="0.01"
            placeholder="Price (incl. GST)"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
          <div className="flex gap-2">
            <Button variant="outline" className="flex-1" onClick={onClose}>
              Cancel
            </Button>
            <Button className="flex-1" disabled={!valid} onClick={submit}>
              Add
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function ChargeModal({ open, onClose, total, gst, subtotal, count, submitting, onCharge }) {
  const [stage, setStage] = useState('method'); // method | cash | processing | done
  const [method, setMethod] = useState('card');
  const [tip, setTip] = useState(0);
  const [tender, setTender] = useState('');
  const [email, setEmail] = useState('');
  const [receipt, setReceipt] = useState(null);

  const [wasOpen, setWasOpen] = useState(false);
  if (open && !wasOpen) {
    setWasOpen(true);
    setStage('method');
    setMethod('card');
    setTip(0);
    setTender('');
    setEmail('');
    setReceipt(null);
  }
  if (!open && wasOpen) setWasOpen(false);
  if (!open) return null;

  const grand = Math.round((total + tip) * 100) / 100;
  const tenderNum = parseFloat(tender) || 0;
  const change = Math.max(0, tenderNum - grand);
  const tipPresets = [5, 10, 15];
  // Empty is fine (walk-in, no receipt); a half-typed address is not — the
  // server would reject the whole sale on it.
  const emailValid = !email.trim() || EMAIL_RE.test(email.trim());

  const doCharge = async (m) => {
    setStage('processing');
    const data = await onCharge({ method: m, tip, email: email.trim() || null });
    if (data) {
      setReceipt(data);
      setStage('done');
    } else {
      setStage(m === 'cash' ? 'cash' : 'method');
    }
  };
  const pick = (m) => {
    if (!emailValid) return;
    setMethod(m);
    if (m === 'cash') setStage('cash');
    else doCharge(m);
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center px-4">
      <div
        className="absolute inset-0 bg-slate-950/50 backdrop-blur-sm"
        onClick={submitting ? undefined : onClose}
      />
      <div className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
        <div className="bg-slate-900 text-white px-6 py-5 text-center">
          <p className="text-[11px] font-mono uppercase tracking-wider text-slate-400">Amount due</p>
          <p className="text-[38px] font-bold tracking-tight tabular-nums leading-none mt-1">
            {fmt.moneyFull(grand)}
          </p>
          <p className="text-[11px] text-slate-400 mt-1.5">
            {count} item{count === 1 ? '' : 's'} · incl. {fmt.moneyFull(gst)} GST
            {tip > 0 && ` · ${fmt.moneyFull(tip)} tip`}
          </p>
        </div>

        <div className="p-6">
          {stage === 'method' && (
            <div className="space-y-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                  Add a tip
                </p>
                <div className="grid grid-cols-4 gap-2">
                  <button
                    onClick={() => setTip(0)}
                    className={cn(
                      'h-10 rounded-lg text-sm font-medium border',
                      tip === 0
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300',
                    )}
                  >
                    None
                  </button>
                  {tipPresets.map((p) => {
                    const amt = Math.round(subtotal * p) / 100;
                    return (
                      <button
                        key={p}
                        onClick={() => setTip(amt)}
                        className={cn(
                          'h-10 rounded-lg text-sm font-medium border flex flex-col items-center justify-center leading-none',
                          Math.abs(tip - amt) < 0.005 && amt > 0
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300',
                        )}
                      >
                        <span>{p}%</span>
                        <span className="text-[9px] opacity-70 mt-0.5 font-mono">{fmt.moneyFull(amt)}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                  Email receipt to <span className="normal-case tracking-normal font-normal">(optional)</span>
                </p>
                <Input
                  type="email"
                  inputMode="email"
                  autoComplete="off"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="customer@example.com"
                  aria-invalid={!emailValid}
                  className={cn(!emailValid && 'border-red-300 focus:border-red-400')}
                />
                <p className={cn('text-[11px] mt-1', emailValid ? 'text-slate-400' : 'text-red-600')}>
                  {emailValid
                    ? 'We’ll email the tax receipt as soon as the payment is approved.'
                    : 'That doesn’t look like a valid email address.'}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                  Payment method
                </p>
                <div className="space-y-2">
                  {[
                    {
                      m: 'card',
                      label: 'Card',
                      sub: 'Tap, insert or swipe',
                      icon: I.card,
                      tone: 'bg-blue-50 text-blue-600',
                    },
                    {
                      m: 'cash',
                      label: 'Cash',
                      sub: 'Enter amount tendered',
                      icon: I.banknote,
                      tone: 'bg-emerald-50 text-emerald-600',
                    },
                  ].map(({ m, label, sub, icon: Ic, tone }) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => pick(m)}
                      disabled={!emailValid}
                      className="w-full flex items-center gap-3 p-3 rounded-xl border border-slate-200 bg-white hover:border-slate-900 hover:shadow-sm transition-all text-left group disabled:opacity-50 disabled:pointer-events-none"
                    >
                      <div className={cn('w-10 h-10 rounded-lg flex items-center justify-center', tone)}>
                        <Ic size={19} />
                      </div>
                      <div className="flex-1">
                        <p className="text-sm font-semibold text-slate-900">{label}</p>
                        <p className="text-[11px] text-slate-500">{sub}</p>
                      </div>
                      <I.chevRight
                        size={16}
                        className="text-slate-300 group-hover:text-slate-900 group-hover:translate-x-0.5 transition-all"
                      />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {stage === 'cash' && (
            <div className="space-y-4">
              <div>
                <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5 block">
                  Amount tendered
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-lg font-mono">
                    $
                  </span>
                  <input
                    autoFocus
                    type="number"
                    min="0"
                    step="0.01"
                    value={tender}
                    onChange={(e) => setTender(e.target.value)}
                    placeholder={grand.toFixed(2)}
                    className="w-full h-14 rounded-xl border border-slate-200 bg-white pl-8 pr-4 text-2xl font-bold font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400"
                  />
                </div>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {[grand, Math.ceil(grand / 5) * 5, Math.ceil(grand / 10) * 10, Math.ceil(grand / 50) * 50]
                  .filter((v, i, a) => a.indexOf(v) === i)
                  .slice(0, 4)
                  .map((v) => (
                    <button
                      key={v}
                      onClick={() => setTender(v.toFixed(2))}
                      className="h-10 rounded-lg border border-slate-200 bg-white text-sm font-medium text-slate-700 hover:border-slate-300 font-mono"
                    >
                      {v === grand ? 'Exact' : `$${v}`}
                    </button>
                  ))}
              </div>
              <div className="flex items-center justify-between px-4 py-3 rounded-xl bg-slate-50 border border-slate-100">
                <span className="text-sm text-slate-600">Change due</span>
                <span className="text-xl font-bold text-emerald-600 font-mono tabular-nums">
                  {fmt.moneyFull(change)}
                </span>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" className="flex-1" onClick={() => setStage('method')}>
                  Back
                </Button>
                <Button className="flex-1" disabled={tenderNum < grand} onClick={() => doCharge('cash')}>
                  Confirm cash
                </Button>
              </div>
            </div>
          )}

          {stage === 'processing' && (
            <div className="py-8 flex flex-col items-center text-center">
              <div className="w-14 h-14 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center mb-4">
                <I.loader size={26} className="animate-spin" />
              </div>
              <p className="text-sm font-semibold text-slate-900">
                {method === 'cash' ? 'Recording payment…' : 'Charging card…'}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                {method === 'cash' ? 'Opening cash drawer' : 'Completing the sale'}
              </p>
            </div>
          )}

          {stage === 'done' && receipt && (
            <div className="space-y-4">
              <div className="py-4 flex flex-col items-center text-center">
                <div className="w-16 h-16 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mb-3">
                  <I.checkCircle size={32} />
                </div>
                <p className="text-lg font-bold text-slate-900">Payment approved</p>
                <p className="text-sm text-slate-500 mt-0.5">
                  Receipt {receipt.invoice.invoice_number} · {fmt.moneyFull(grand)}
                  {method === 'cash' && change > 0 && ` · ${fmt.moneyFull(change)} change`}
                </p>
                {receipt.receipt_email ? (
                  <p className="mt-2 inline-flex items-center gap-1.5 text-[12px] text-emerald-700 bg-emerald-50 border border-emerald-100 rounded-full px-2.5 py-1">
                    <I.mail size={12} /> Receipt emailed to {receipt.receipt_email}
                  </p>
                ) : (
                  email.trim() && (
                    <p className="mt-2 inline-flex items-center gap-1.5 text-[12px] text-amber-700 bg-amber-50 border border-amber-100 rounded-full px-2.5 py-1">
                      <I.info size={12} /> Sale completed, but the receipt email couldn’t be sent
                    </p>
                  )
                )}
              </div>
              <Button className="w-full" size="lg" onClick={onClose}>
                <I.plus size={16} className="mr-1.5" /> New sale
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Register({ workspaceId }) {
  const productsQ = useProducts(workspaceId, { limit: 200 });
  const createSale = useCreatePosSale(workspaceId);
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState([]);
  const [held, setHeld] = useState([]);
  const [charging, setCharging] = useState(false);
  const [customOpen, setCustomOpen] = useState(false);
  const [saleKey, setSaleKey] = useState(() => crypto.randomUUID());

  const products = useMemo(() => {
    const all = (productsQ.data?.pages || []).flatMap((pg) => pg.data || []);
    return all.filter((p) => p.visible_pos !== false && unitPrice(p) > 0);
  }, [productsQ.data]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) => p.name.toLowerCase().includes(q) || (p.sku || '').toLowerCase().includes(q),
    );
  }, [products, search]);

  const productImage = (p) => p.image_url || (Array.isArray(p.images) ? p.images[0] : null) || null;
  const addProduct = (p) =>
    addLine({
      key: p.id,
      product_id: p.id,
      name: p.name,
      unit_price: unitPrice(p),
      color: productColor(p),
      image: productImage(p),
    });
  const addCustom = ({ name, unit_price }) =>
    addLine({ key: `adhoc-${crypto.randomUUID()}`, product_id: null, name, unit_price, color: '#334155' });
  function addLine(item) {
    setCart((c) => {
      const ex = item.product_id ? c.find((l) => l.product_id === item.product_id) : null;
      if (ex) return c.map((l) => (l === ex ? { ...l, qty: l.qty + 1 } : l));
      return [...c, { ...item, qty: 1 }];
    });
  }
  const inc = (key) => setCart((c) => c.map((l) => (l.key === key ? { ...l, qty: l.qty + 1 } : l)));
  const dec = (key) =>
    setCart((c) => c.flatMap((l) => (l.key === key ? (l.qty > 1 ? [{ ...l, qty: l.qty - 1 }] : []) : [l])));
  const removeLine = (key) => setCart((c) => c.filter((l) => l.key !== key));
  const clear = () => {
    setCart([]);
    setSaleKey(crypto.randomUUID());
  };

  const total = useMemo(() => cart.reduce((s, l) => s + l.unit_price * l.qty, 0), [cart]);
  const gst = Math.round((total / GST_DIVISOR) * 100) / 100;
  const count = cart.reduce((s, l) => s + l.qty, 0);

  const park = () => {
    if (!cart.length) return;
    setHeld((h) => [...h, { id: crypto.randomUUID(), cart, at: new Date(), total }]);
    toast.success(`Sale parked · ${count} items`);
    clear();
  };
  const resume = (h) => {
    setCart(h.cart);
    setHeld((list) => list.filter((x) => x.id !== h.id));
  };

  const onCharge = async ({ method, tip, email }) => {
    const body = {
      payment_method: method,
      tip_amount: tip || 0,
      ...(email ? { receipt_email: email } : {}),
      lines: cart.map((l) =>
        l.product_id
          ? { product_id: l.product_id, quantity: l.qty }
          : { name: l.name, unit_price: l.unit_price, quantity: l.qty },
      ),
    };
    try {
      const res = await createSale.mutateAsync({ body, idempotencyKey: saleKey });
      return res.data;
    } catch (err) {
      toast.error(err.message || 'Sale could not be completed');
      return null;
    }
  };
  const finishSale = () => {
    setCharging(false);
    clear();
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-4 h-[calc(100vh-15rem)]">
      <div className="flex flex-col min-h-0">
        <div className="flex items-center gap-2 mb-3">
          <div className="relative flex-1">
            <I.search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search or scan a product…"
              className="pl-9"
            />
          </div>
          <Button
            variant="outline"
            onClick={() => setCustomOpen(true)}
            title="Add a one-off item not in your catalogue"
          >
            <I.plus size={14} className="mr-1" /> Custom item
          </Button>
        </div>
        <Card className="flex-1 min-h-0 overflow-hidden p-3">
          <div className="h-full overflow-y-auto -mr-1 pr-1">
            {productsQ.isLoading ? (
              <div className="h-full flex items-center justify-center text-sm text-slate-400">
                Loading products…
              </div>
            ) : filtered.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-slate-400 text-center px-6">
                No products match “{search}”. Use “Custom item” for a one-off.
              </div>
            ) : (
              <div className="grid grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-2.5">
                {filtered.map((p) => (
                  <ProductTile key={p.id} product={p} onAdd={addProduct} />
                ))}
              </div>
            )}
          </div>
        </Card>
      </div>

      <Card className="flex flex-col min-h-0 overflow-hidden p-0">
        <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
          <div>
            <p className="text-sm font-bold text-slate-900">Current sale</p>
            <p className="text-[11px] text-slate-400">Counter 1</p>
          </div>
          <div className="flex items-center gap-1">
            {held.length > 0 && (
              <button
                onClick={() => resume(held[held.length - 1])}
                className="h-8 px-2.5 rounded-lg hover:bg-slate-100 text-slate-500 flex items-center gap-1.5 text-xs font-medium"
              >
                <I.inbox size={14} /> Parked{' '}
                <span className="px-1.5 rounded-full bg-slate-200 text-slate-700 text-[10px] font-semibold">
                  {held.length}
                </span>
              </button>
            )}
            {cart.length > 0 && (
              <button
                onClick={clear}
                title="Clear sale"
                className="w-8 h-8 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-red-500 flex items-center justify-center"
              >
                <I.trash size={15} />
              </button>
            )}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-4">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-10">
              <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-300 mb-3">
                <I.cart size={22} />
              </div>
              <p className="text-sm font-medium text-slate-500">Cart is empty</p>
              <p className="text-xs text-slate-400 mt-0.5">Tap a product to start a sale</p>
            </div>
          ) : (
            cart.map((l) => (
              <CartLine
                key={l.key}
                line={l}
                onInc={() => inc(l.key)}
                onDec={() => dec(l.key)}
                onRemove={() => removeLine(l.key)}
              />
            ))
          )}
        </div>

        <div className="border-t border-slate-100 p-4 space-y-3">
          <div className="space-y-1 text-[13px]">
            <div className="flex justify-between text-slate-500">
              <span>Subtotal</span>
              <span className="font-mono">{fmt.moneyFull(total - gst)}</span>
            </div>
            <div className="flex justify-between text-slate-500">
              <span>GST (10%)</span>
              <span className="font-mono">{fmt.moneyFull(gst)}</span>
            </div>
            <div className="flex justify-between text-[17px] font-bold text-slate-900 pt-1">
              <span>Total</span>
              <span className="font-mono tabular-nums">{fmt.moneyFull(total)}</span>
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={park} disabled={!cart.length}>
              <I.inbox size={15} className="mr-1" /> Park
            </Button>
            <Button
              size="lg"
              className="flex-1 text-base"
              disabled={!cart.length}
              onClick={() => setCharging(true)}
            >
              Charge {cart.length > 0 ? fmt.moneyFull(total) : ''}
            </Button>
          </div>
        </div>
      </Card>

      <CustomItemModal open={customOpen} onClose={() => setCustomOpen(false)} onAdd={addCustom} />
      <ChargeModal
        open={charging}
        onClose={finishSale}
        total={total}
        gst={gst}
        subtotal={total - gst}
        count={count}
        submitting={createSale.isPending}
        onCharge={onCharge}
      />
    </div>
  );
}

export function PointOfSale() {
  const { currentWorkspace } = useAuth();
  const workspaceId = currentWorkspace?.id;
  const [tab, setTab] = useState('register');

  return (
    <PageShell title="Point of Sale" subtitle="Take payments at the counter, on the floor or on the go.">
      <div className="flex items-center gap-1 border-b border-slate-200 -mt-1 mb-4">
        {[
          { id: 'register', label: 'Register', icon: I.cart },
          { id: 'sales', label: 'Sales', icon: I.receipt },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={cn(
              'flex items-center gap-2 px-4 h-10 text-sm font-medium border-b-2 -mb-px transition-colors',
              tab === t.id
                ? 'border-slate-900 text-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-800',
            )}
          >
            <t.icon size={15} /> {t.label}
          </button>
        ))}
      </div>

      {tab === 'register' ? <Register workspaceId={workspaceId} /> : <SalesTab workspaceId={workspaceId} />}
    </PageShell>
  );
}

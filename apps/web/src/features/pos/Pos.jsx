import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { fmt } from '@/lib/fmt';
import { useAuth } from '@/lib/auth';
import { useProducts, flattenProducts } from '@/lib/queries/product';
import { useCreateSale } from '@/lib/queries/pos';
import { PageShell } from '@/components/ui/page-shell';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { I } from '@/components/ui/icon';

function priceOf(p) {
  return p.sale_price != null ? Number(p.sale_price) : Number(p.price);
}

function newIdempotencyKey() {
  return typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `pos-${Date.now()}-${Math.floor(Math.random() * 1e9)}`;
}

export function Pos() {
  const { currentWorkspace } = useAuth();
  const workspaceId = currentWorkspace?.id;
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState([]); // [{ id, name, price, qty }]
  const [payment, setPayment] = useState('cash');
  const [lastSale, setLastSale] = useState(null);

  const query = useProducts(workspaceId, { q: search || undefined, visible_pos: true, limit: 60 });
  const products = flattenProducts(query);
  const createSale = useCreateSale(workspaceId);

  const total = useMemo(() => cart.reduce((s, l) => s + l.price * l.qty, 0), [cart]);

  const addToCart = (p) => {
    setLastSale(null);
    setCart((c) => {
      const existing = c.find((l) => l.id === p.id);
      if (existing) return c.map((l) => (l.id === p.id ? { ...l, qty: l.qty + 1 } : l));
      return [...c, { id: p.id, name: p.name, price: priceOf(p), qty: 1 }];
    });
  };

  const setQty = (id, qty) =>
    setCart((c) => c.flatMap((l) => (l.id === id ? (qty <= 0 ? [] : [{ ...l, qty }]) : [l])));

  const removeLine = (id) => setCart((c) => c.filter((l) => l.id !== id));

  const checkout = async () => {
    if (cart.length === 0) return;
    try {
      const res = await createSale.mutateAsync({
        idempotencyKey: newIdempotencyKey(),
        payment_method: payment,
        items: cart.map((l) => ({ product_id: l.id, quantity: l.qty })),
      });
      setLastSale(res.data);
      setCart([]);
      toast.success('Sale completed');
    } catch (err) {
      toast.error(err.message || 'Sale failed');
    }
  };

  return (
    <PageShell
      title="Point of sale"
      subtitle="Ring up an in-person sale — stock and your ledger update automatically."
    >
      <div className="pt-4 grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Product grid */}
        <div className="lg:col-span-2 space-y-3">
          <Card className="p-3">
            <div className="relative">
              <I.search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search products…"
                className="pl-9 h-9"
              />
            </div>
          </Card>

          {query.isLoading ? (
            <Card className="p-12 flex items-center justify-center text-slate-400">
              <I.refresh size={20} className="animate-spin" />
            </Card>
          ) : products.length === 0 ? (
            <Card className="p-12 text-center">
              <I.pkg size={28} className="text-slate-300 mx-auto mb-3" />
              <p className="text-sm font-semibold text-slate-900">No products available</p>
              <p className="text-xs text-slate-500 mt-1">Add products (visible on POS) to sell them here.</p>
            </Card>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {products.map((p) => {
                const outOfStock = p.track_inventory && Number(p.stock_quantity) <= 0;
                return (
                  <button
                    key={p.id}
                    type="button"
                    disabled={outOfStock}
                    onClick={() => addToCart(p)}
                    className="text-left rounded-xl border border-slate-200 bg-white p-3 hover:border-slate-300 hover:shadow-sm transition disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <div className="aspect-square rounded-lg bg-slate-50 mb-2 flex items-center justify-center overflow-hidden">
                      {p.image_url ? (
                        <img src={p.image_url} alt={p.name} className="w-full h-full object-cover" />
                      ) : (
                        <I.pkg size={22} className="text-slate-300" />
                      )}
                    </div>
                    <div className="text-sm font-medium text-slate-900 line-clamp-2">{p.name}</div>
                    <div className="mt-0.5 text-sm font-semibold text-slate-900">
                      {fmt.moneyFull(priceOf(p))}
                    </div>
                    {p.track_inventory && (
                      <div className="text-[11px] text-slate-400">
                        {outOfStock ? 'Out of stock' : `${p.stock_quantity} in stock`}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Cart */}
        <div className="space-y-3">
          <Card className="p-4 space-y-3">
            <div className="flex items-center gap-2">
              <I.cart size={16} className="text-slate-500" />
              <h2 className="text-sm font-semibold text-slate-900">Cart</h2>
              {cart.length > 0 && (
                <span className="ml-auto text-xs text-slate-400">{cart.length} item(s)</span>
              )}
            </div>

            {cart.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">Tap a product to add it to the cart.</p>
            ) : (
              <div className="space-y-2">
                {cart.map((l) => (
                  <div key={l.id} className="flex items-center gap-2">
                    <div className="flex-1 min-w-0">
                      <div className="text-sm text-slate-900 truncate">{l.name}</div>
                      <div className="text-[11px] text-slate-500">{fmt.moneyFull(l.price)} ea</div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setQty(l.id, l.qty - 1)}
                        className="w-6 h-6 rounded border border-slate-200 text-slate-600 hover:bg-slate-50"
                      >
                        <I.minus size={12} className="mx-auto" />
                      </button>
                      <span className="w-6 text-center text-sm tabular-nums">{l.qty}</span>
                      <button
                        type="button"
                        onClick={() => setQty(l.id, l.qty + 1)}
                        className="w-6 h-6 rounded border border-slate-200 text-slate-600 hover:bg-slate-50"
                      >
                        <I.plus size={12} className="mx-auto" />
                      </button>
                    </div>
                    <div className="w-16 text-right text-sm font-medium tabular-nums">
                      {fmt.moneyFull(l.price * l.qty)}
                    </div>
                    <button
                      type="button"
                      onClick={() => removeLine(l.id)}
                      className="text-slate-300 hover:text-red-500"
                      aria-label="Remove"
                    >
                      <I.x size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="border-t border-slate-100 pt-3 flex items-center justify-between">
              <span className="text-sm text-slate-500">Total</span>
              <span className="text-lg font-semibold text-slate-900 tabular-nums">
                {fmt.moneyFull(total)}
              </span>
            </div>

            <div className="space-y-2">
              <NativeSelect value={payment} onChange={(e) => setPayment(e.target.value)}>
                <option value="cash">Cash</option>
                <option value="card">Card</option>
                <option value="other">Other</option>
              </NativeSelect>
              <Button
                variant="primary"
                size="lg"
                className="w-full"
                disabled={cart.length === 0 || createSale.isPending}
                onClick={checkout}
              >
                {createSale.isPending ? 'Processing…' : `Charge ${fmt.moneyFull(total)}`}
              </Button>
            </div>
          </Card>

          {lastSale && (
            <Card className="p-4 space-y-1 border-emerald-200 bg-emerald-50/40">
              <div className="flex items-center gap-2 text-emerald-700">
                <I.checkCircle size={16} />
                <h2 className="text-sm font-semibold">Sale complete</h2>
              </div>
              <p className="text-xs text-slate-600">
                Order <span className="font-medium">{lastSale.order?.order_number}</span> · Invoice{' '}
                <span className="font-medium">{lastSale.invoice?.invoice_number}</span>
              </p>
              <p className="text-xs text-slate-600">
                Charged <span className="font-medium">{fmt.moneyFull(Number(lastSale.order?.total))}</span>{' '}
                (incl. GST {fmt.moneyFull(Number(lastSale.order?.gst_amount))})
              </p>
            </Card>
          )}
        </div>
      </div>
    </PageShell>
  );
}

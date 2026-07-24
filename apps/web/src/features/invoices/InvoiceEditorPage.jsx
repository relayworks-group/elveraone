import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { NativeSelect } from '@/components/ui/native-select';
import { ProductPicker } from './ProductPicker';
import { CustomerPicker } from './CustomerPicker';
import { I } from '@/components/ui/icon';
import { cn } from '@/lib/cn';
import { fmt } from '@/lib/fmt';
import { useAuth } from '@/lib/auth';
import { useInvoice, useCreateInvoice, useUpdateInvoice, useSendInvoice } from '@/lib/queries/invoice';
import { useProducts, flattenProducts } from '@/lib/queries/product';
import { explainError } from '@/lib/explain-error';
import { GST_STATUS_OPTIONS, INV_TERMS, termLabelToDays } from './constants';
import { addDays, formatLongDate, todayIso, totalsFor } from './helpers';

function composeCustomerAddress(cust) {
  const a = cust?.address;
  const parts = [];
  if (a && typeof a === 'object' && !Array.isArray(a)) {
    const known = [
      'line1',
      'line2',
      'street',
      'address',
      'city',
      'state',
      'postcode',
      'postal_code',
      'country',
    ];
    for (const k of known) {
      if (typeof a[k] === 'string' && a[k].trim()) parts.push(a[k].trim());
    }
    if (parts.length === 0) {
      for (const v of Object.values(a)) if (typeof v === 'string' && v.trim()) parts.push(v.trim());
    }
  } else if (typeof a === 'string' && a.trim()) {
    parts.push(a.trim());
  }
  if (cust?.city && !parts.includes(cust.city)) parts.push(cust.city);
  return parts.filter(Boolean).join(', ');
}

export function InvoiceEditorPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { currentWorkspace } = useAuth();
  const workspaceId = currentWorkspace?.id;

  const isEdit = !!id;
  const invoiceQ = useInvoice(workspaceId, isEdit ? id : null);
  const createMut = useCreateInvoice(workspaceId);
  const updateMut = useUpdateInvoice(workspaceId);
  const sendMut = useSendInvoice(workspaceId);

  if (isEdit && invoiceQ.isLoading) {
    return <div className="px-5 py-12 text-center text-slate-400 text-sm">Loading invoice…</div>;
  }
  if (isEdit && (invoiceQ.isError || !invoiceQ.data)) {
    return (
      <div className="px-5 py-12 text-center">
        <p className="text-sm text-rose-600">Couldn&rsquo;t load that invoice.</p>
        <Button variant="outline" size="sm" className="mt-3" onClick={() => navigate('/invoices')}>
          Back to invoices
        </Button>
      </div>
    );
  }

  return (
    <EditorForm
      existing={isEdit ? invoiceQ.data : null}
      onCancel={() => (isEdit ? navigate(`/invoices/${id}`) : navigate('/invoices'))}
      onSubmitDraft={async (payload) => {
        try {
          if (isEdit) {
            await updateMut.mutateAsync({ id, ...payload, status: payload.status || 'draft' });
            toast.success('Draft saved');
            navigate(`/invoices/${id}`);
          } else {
            const res = await createMut.mutateAsync({ ...payload, status: 'draft' });
            const newId = res?.data?.id;
            toast.success('Draft saved');
            navigate(newId ? `/invoices/${newId}` : '/invoices');
          }
        } catch (err) {
          toast.error(explainError(err, 'Could not save invoice'));
        }
      }}
      onSubmitSend={async (payload) => {
        try {
          let invoiceId = id;
          if (isEdit) {
            await updateMut.mutateAsync({ id, ...payload });
          } else {
            const res = await createMut.mutateAsync(payload);
            invoiceId = res?.data?.id;
          }
          if (!invoiceId) throw new Error('Invoice ID missing after save');
          await sendMut.mutateAsync({ id: invoiceId });
          toast.success(`Sent to ${payload.customer_email || 'customer'}`);
          navigate(`/invoices/${invoiceId}`);
        } catch (err) {
          toast.error(explainError(err, 'Could not send invoice'));
        }
      }}
      busy={createMut.isPending || updateMut.isPending || sendMut.isPending}
    />
  );
}

// ── Editor form ─────────────────────────────────────────────────

function EditorForm({ existing, onCancel, onSubmitDraft, onSubmitSend, busy }) {
  const navigate = useNavigate();
  const { currentWorkspace } = useAuth();
  const productsQ = useProducts(currentWorkspace?.id, { limit: 200 });
  const products = flattenProducts(productsQ);

  const [customerName, setCustomerName] = useState(existing?.customer_name || '');
  const [customerEmail, setCustomerEmail] = useState(existing?.customer_email || '');
  const [customerAddress, setCustomerAddress] = useState(existing?.customer_address || '');
  const [issueDate, setIssueDate] = useState(existing?.issue_date || todayIso());
  const [termsLabel, setTermsLabel] = useState(existing?.terms || 'Net 14');
  const [dueDate, setDueDate] = useState(
    existing?.due_date ||
      addDays(existing?.issue_date || todayIso(), termLabelToDays(existing?.terms || 'Net 14')),
  );
  const [notes, setNotes] = useState(existing?.notes || '');
  const [items, setItems] = useState(
    existing?.items?.length
      ? existing.items.map((l) => ({
          description: l.description || '',
          quantity: Number(l.quantity ?? 1),
          rate: Number(l.rate ?? 0),
          gst_status: l.gst_status || 'gst',
          gst_mode: l.gst_mode || 'exclusive',
          product_id: l.product_id ?? null,
          sku: l.sku ?? null,
        }))
      : [emptyItem()],
  );
  // Invoice-level GST entry mode (INV-104) — applies to every line. Seeded
  // from the existing lines; toggling restamps all lines.
  const [gstMode, setGstMode] = useState(existing?.items?.[0]?.gst_mode || 'exclusive');
  const [dirty, setDirty] = useState(false);
  const touch = () => setDirty(true);

  // When the user picks a terms preset, re-derive the due date from
  // the current issue date. They can still override manually.
  const setTerms = (label) => {
    setTermsLabel(label);
    setDueDate(addDays(issueDate, termLabelToDays(label)));
    touch();
  };

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, []);

  // beforeunload guard for unsaved changes.
  useEffect(() => {
    if (!dirty) return undefined;
    const h = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [dirty]);

  const setItem = (i, patch) => {
    setItems(items.map((it, idx) => (idx === i ? { ...it, ...patch } : it)));
    touch();
  };
  const addItem = () => {
    setItems([...items, emptyItem(gstMode)]);
    touch();
  };
  const removeItem = (i) => {
    setItems(items.length === 1 ? [emptyItem(gstMode)] : items.filter((_, idx) => idx !== i));
    touch();
  };
  const applyGstMode = (mode) => {
    setGstMode(mode);
    setItems(items.map((it) => ({ ...it, gst_mode: mode })));
    touch();
  };
  // INV-105 — picking a catalogue product prefills the line; the merchant
  // can still edit the text/rate afterwards. Clearing it ('') unlinks.
  const pickProduct = (i, productId) => {
    if (!productId) {
      setItem(i, { product_id: null, sku: null });
      return;
    }
    const p = products.find((x) => x.id === productId);
    if (!p) return;
    setItem(i, {
      product_id: p.id,
      sku: p.sku || null,
      description: items[i].description?.trim() ? items[i].description : p.name,
      rate: Number(p.sale_price ?? p.price ?? 0) || 0,
    });
  };

  const totals = useMemo(() => totalsFor(items), [items]);

  const validItems = items.filter((it) => it.description.trim() && Number(it.quantity) > 0);

  // Field-level validation. Computed live so messages clear as the user
  // fixes them, but only surfaced after a save attempt (`attempted`).
  const [attempted, setAttempted] = useState(false);
  const [pending, setPending] = useState(null); // 'draft' | 'send' — which button is in-flight
  const errors = useMemo(() => {
    const e = {};
    if (!customerName.trim()) e.customer_name = 'Customer name is required';
    if (!issueDate) e.issue_date = 'Issue date is required';
    if (validItems.length === 0) e.items = 'Add at least one line item with a description and quantity';
    return e;
  }, [customerName, issueDate, validItems.length]);
  const errFor = (field) => (attempted ? errors[field] : null);

  const submit = (kind) => {
    setAttempted(true);
    if (Object.keys(errors).length > 0) {
      const first = Object.values(errors)[0];
      toast.error(first || 'Please fix the highlighted fields before saving.');
      return;
    }
    setPending(kind);
    const run = kind === 'send' ? onSubmitSend : onSubmitDraft;
    Promise.resolve(run(buildPayload())).finally(() => setPending(null));
  };

  const buildPayload = () => ({
    customer_name: customerName.trim(),
    customer_email: customerEmail.trim() || null,
    customer_address: customerAddress.trim() || null,
    issue_date: issueDate,
    due_date: dueDate || null,
    terms: termsLabel || null,
    notes: notes.trim() || null,
    items: validItems.map((it) => ({
      description: it.description.trim(),
      quantity: Number(it.quantity),
      rate: Number(it.rate),
      gst_status: it.gst_status,
      gst_mode: it.gst_mode || gstMode,
      // Only send a catalogue link when it's a real id (26-char ULID); a
      // stale/imported value would otherwise fail validation cryptically.
      product_id: it.product_id && String(it.product_id).length === 26 ? it.product_id : null,
      sku: it.sku || null,
    })),
  });

  const handleCancel = () => {
    if (dirty && !window.confirm('Discard unsaved changes?')) return;
    onCancel?.();
  };

  return (
    <div className="px-5 pb-12">
      {/* Sticky header — AppLayout's `<main>` already adds the 56-px
          padding-top to clear the fixed global header, so we pin to
          `top-0` (the top of the scroll port), not `top-14`. */}
      <div className="sticky top-0 z-30 -mx-5 px-5 bg-slate-100/90 backdrop-blur-md border-b border-slate-200/70">
        <div className="py-3 flex items-center gap-3 flex-wrap">
          <button
            type="button"
            onClick={handleCancel}
            className="w-9 h-9 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center text-slate-700 shrink-0"
            aria-label="Back"
          >
            <I.arrowLeft size={15} />
          </button>
          <div className="min-w-0">
            <nav className="flex items-center gap-1.5 text-xs text-slate-500">
              <button type="button" onClick={() => navigate('/invoices')} className="hover:text-slate-900">
                Invoices
              </button>
              <I.chevRight size={11} className="text-slate-300" />
              <span className="text-slate-900 font-medium">{existing ? 'Edit' : 'New invoice'}</span>
            </nav>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight mt-0.5">
              {existing ? `Edit ${existing.invoice_number}` : 'New invoice'}
            </h1>
          </div>
          <div className="flex items-center gap-2 ml-auto flex-wrap">
            {dirty ? (
              <span className="text-[11px] text-amber-700 bg-amber-50 px-2 py-1 rounded-md font-medium inline-flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500" /> Unsaved
              </span>
            ) : null}
            <Button variant="outline" onClick={handleCancel} disabled={busy}>
              Cancel
            </Button>
            <Button variant="outline" onClick={() => submit('draft')} disabled={busy}>
              {busy && pending === 'draft' ? (
                <>
                  <I.loader size={13} className="animate-spin" /> Saving…
                </>
              ) : (
                'Save draft'
              )}
            </Button>
            <Button variant="primary" onClick={() => submit('send')} disabled={busy}>
              {busy && pending === 'send' ? (
                <>
                  <I.loader size={13} className="animate-spin" /> Sending…
                </>
              ) : (
                <>
                  <I.send size={13} /> Save &amp; send
                </>
              )}
            </Button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_300px] gap-5 mt-5">
        <div className="space-y-4 min-w-0">
          {/* Bill to */}
          <Card className="p-5">
            <div className="flex items-center justify-between gap-3 mb-1">
              <SectionH title="Bill to" />
              <CustomerPicker
                onPick={(cust) => {
                  setCustomerName(cust.name || '');
                  setCustomerEmail(cust.email || '');
                  setCustomerAddress(composeCustomerAddress(cust));
                  touch();
                }}
              />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-w-xl">
              <div>
                <Label className="mb-1.5 block">
                  Customer <span className="text-rose-500">*</span>
                </Label>
                <Input
                  value={customerName}
                  onChange={(e) => {
                    setCustomerName(e.target.value);
                    touch();
                  }}
                  placeholder="Atlas Coffee Co."
                  aria-invalid={!!errFor('customer_name')}
                  className={
                    errFor('customer_name') ? 'border-rose-400 focus-visible:ring-rose-200' : undefined
                  }
                />
                {errFor('customer_name') && <FieldError>{errFor('customer_name')}</FieldError>}
              </div>
              <div>
                <Label className="mb-1.5 block">Email</Label>
                <Input
                  type="email"
                  value={customerEmail}
                  onChange={(e) => {
                    setCustomerEmail(e.target.value);
                    touch();
                  }}
                  placeholder="accounts@…"
                />
              </div>
              <div className="md:col-span-2">
                <Label className="mb-1.5 block">
                  Address <span className="text-slate-400">(optional)</span>
                </Label>
                <Textarea
                  rows={2}
                  value={customerAddress}
                  onChange={(e) => {
                    setCustomerAddress(e.target.value);
                    touch();
                  }}
                  placeholder="21 Foveaux St, Surry Hills NSW 2010"
                />
              </div>
            </div>
          </Card>

          {/* Dates & terms */}
          <Card className="p-5">
            <SectionH title="Dates & terms" />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 max-w-xl">
              <div>
                <Label className="mb-1.5 block">Issued</Label>
                <Input
                  type="date"
                  value={issueDate}
                  onChange={(e) => {
                    const v = e.target.value;
                    setIssueDate(v);
                    setDueDate(addDays(v, termLabelToDays(termsLabel)));
                    touch();
                  }}
                  aria-invalid={!!errFor('issue_date')}
                  className={errFor('issue_date') ? 'border-rose-400 focus-visible:ring-rose-200' : undefined}
                />
                {errFor('issue_date') && <FieldError>{errFor('issue_date')}</FieldError>}
              </div>
              <div>
                <Label className="mb-1.5 block">Terms</Label>
                <NativeSelect value={termsLabel} onChange={(e) => setTerms(e.target.value)}>
                  {INV_TERMS.map((t) => (
                    <option key={t.id} value={t.label}>
                      {t.label}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <div>
                <Label className="mb-1.5 block">Due</Label>
                <Input
                  type="date"
                  value={dueDate}
                  onChange={(e) => {
                    setDueDate(e.target.value);
                    touch();
                  }}
                />
              </div>
            </div>
            <p className="text-[11px] text-slate-500 mt-2">
              Due defaults to {formatLongDate(dueDate)} ({termsLabel} from {formatLongDate(issueDate)}).
            </p>
          </Card>

          {/* Items */}
          <Card className="p-5">
            <div className="flex items-center justify-between gap-3 mb-4 flex-wrap">
              <p className="text-sm font-semibold text-slate-900">Items</p>
              {/* INV-104 — GST entry mode, applied to every line */}
              <div className="inline-flex items-center gap-2">
                <span className="text-[11px] text-slate-500">Amounts are</span>
                <div className="inline-flex p-0.5 rounded-lg border border-slate-200 bg-white">
                  {[
                    { v: 'exclusive', l: 'GST exclusive' },
                    { v: 'inclusive', l: 'GST inclusive' },
                  ].map((o) => (
                    <button
                      key={o.v}
                      type="button"
                      onClick={() => applyGstMode(o.v)}
                      className={cn(
                        'px-2.5 h-7 rounded-md text-xs font-medium transition-colors',
                        gstMode === o.v ? 'bg-slate-900 text-white' : 'text-slate-500 hover:text-slate-900',
                      )}
                    >
                      {o.l}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className="overflow-hidden border border-slate-200 rounded-lg">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 border-b border-slate-200">
                  <tr className="text-left">
                    <th className="px-3 py-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      Description
                    </th>
                    <th className="px-3 py-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500 w-20">
                      Qty
                    </th>
                    <th className="px-3 py-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500 w-28 text-right">
                      Unit price
                    </th>
                    <th className="px-3 py-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500 w-32">
                      GST
                    </th>
                    <th className="px-3 py-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500 w-28 text-right">
                      Amount
                    </th>
                    <th className="w-10 px-2 py-2" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((it, i) => {
                    const amount = Number(it.quantity || 0) * Number(it.rate || 0);
                    return (
                      <tr key={i}>
                        <td className="px-3 py-2 align-middle">
                          <div className="flex items-center gap-2">
                            {products.length > 0 && (
                              <ProductPicker
                                products={products}
                                value={it.product_id || ''}
                                onPick={(id) => pickProduct(i, id)}
                              />
                            )}
                            <Input
                              value={it.description}
                              onChange={(e) => setItem(i, { description: e.target.value })}
                              placeholder="Item or service"
                              className="h-8 flex-1 min-w-0"
                            />
                          </div>
                          {it.sku && (
                            <p className="text-[10px] font-mono text-slate-400 mt-1">SKU {it.sku}</p>
                          )}
                        </td>
                        <td className="px-3 py-2">
                          <Input
                            type="number"
                            min="0"
                            step="1"
                            value={it.quantity}
                            onChange={(e) =>
                              setItem(i, {
                                quantity: e.target.value === '' ? '' : Number(e.target.value),
                              })
                            }
                            className="h-8 font-mono text-xs"
                          />
                        </td>
                        <td className="px-3 py-2">
                          <div className="relative">
                            <span className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-400 font-mono text-[10px]">
                              $
                            </span>
                            <Input
                              type="number"
                              step="0.01"
                              min="0"
                              value={it.rate}
                              onChange={(e) =>
                                setItem(i, {
                                  rate: e.target.value === '' ? '' : Number(e.target.value),
                                })
                              }
                              className="h-8 font-mono text-xs pl-5 text-right"
                            />
                          </div>
                        </td>
                        <td className="px-3 py-2">
                          <NativeSelect
                            value={it.gst_status}
                            onChange={(e) => setItem(i, { gst_status: e.target.value })}
                            className="[&_select]:h-8 [&_select]:text-xs"
                          >
                            {GST_STATUS_OPTIONS.map((o) => (
                              <option key={o.v} value={o.v}>
                                {o.l}
                              </option>
                            ))}
                          </NativeSelect>
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-sm font-semibold text-slate-900 tabular-nums">
                          {fmt.moneyFull(amount)}
                        </td>
                        <td className="px-2 py-2">
                          <button
                            type="button"
                            onClick={() => removeItem(i)}
                            className="w-7 h-7 rounded-md hover:bg-rose-50 text-slate-400 hover:text-rose-600 flex items-center justify-center"
                            aria-label="Remove line"
                          >
                            <I.trash size={12} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <button
              type="button"
              onClick={addItem}
              className="w-full mt-2 h-9 rounded-md border border-dashed border-slate-300 text-xs text-slate-600 hover:border-slate-900 hover:text-slate-900 inline-flex items-center justify-center gap-1"
            >
              <I.plus size={11} /> Add line
            </button>
            {errFor('items') && <FieldError>{errFor('items')}</FieldError>}
          </Card>

          {/* Notes */}
          <Card className="p-5">
            <SectionH title="Notes" />
            <Textarea
              rows={3}
              value={notes}
              onChange={(e) => {
                setNotes(e.target.value);
                touch();
              }}
              placeholder="Payment details, thank-you note, PO reference…"
            />
          </Card>
        </div>

        {/* Summary sidebar */}
        <aside>
          <div className="lg:sticky lg:top-32 space-y-3">
            <Card className="p-4">
              <p className="text-[10px] font-mono uppercase tracking-wider text-slate-500 mb-3">Summary</p>
              <div className="space-y-1.5 text-sm">
                <SumRow label="Subtotal" value={fmt.moneyFull(totals.subtotal)} />
                <SumRow label="GST" value={fmt.moneyFull(totals.gst_total)} />
                <div className="flex justify-between font-bold text-slate-900 text-base pt-2 border-t border-slate-100">
                  <span>Total AUD</span>
                  <span className="font-mono tabular-nums">{fmt.moneyFull(totals.total)}</span>
                </div>
              </div>
            </Card>
            <div className="p-3 rounded-xl border border-slate-200/70 bg-slate-50/60">
              <div className="flex items-start gap-2">
                <I.info size={13} className="text-slate-500 mt-0.5" />
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  &ldquo;Save draft&rdquo; keeps editing later. &ldquo;Save &amp; send&rdquo; renders a PDF,
                  attaches it, and emails the customer.
                </p>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

function emptyItem(gstMode = 'exclusive') {
  return {
    description: '',
    quantity: 1,
    rate: 0,
    gst_status: 'gst',
    gst_mode: gstMode,
    product_id: null,
    sku: null,
  };
}

function FieldError({ children }) {
  return (
    <p className="mt-1.5 text-xs text-rose-600 flex items-center gap-1">
      <I.alertTri size={12} className="shrink-0" />
      {children}
    </p>
  );
}

function SectionH({ title }) {
  return <p className="text-sm font-semibold text-slate-900 mb-4">{title}</p>;
}

function SumRow({ label, value, className }) {
  return (
    <div className={cn('flex justify-between text-slate-600', className)}>
      <span>{label}</span>
      <span className="font-mono tabular-nums">{value}</span>
    </div>
  );
}

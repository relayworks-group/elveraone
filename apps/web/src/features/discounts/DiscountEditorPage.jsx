import { useEffect, useMemo, useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { DiscountCodeCreateSchema, DiscountCodeUpdateSchema } from '@elvera/shared';
import { cn } from '@/lib/cn';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Switch } from '@/components/ui/switch';
import { I } from '@/components/ui/icon';
import { ConfirmModal } from '../products/ConfirmModal';
import { DISCOUNT_TYPES } from './DiscountsList';

const EMPTY = {
  code: '',
  name: '',
  type: 'percentage',
  value: 10,
  minimum_order: 0,
  usage_limit: '',
  customer_segment: 'All customers',
  start_date: '',
  expiry_date: '',
  applies_to: 'all',
  combinable: false,
  channels: { storefront: true, pos: true, wholesale: false },
  is_active: false,
  description: '',
};

const CUSTOMER_AUDIENCES = [
  'All customers',
  'New customers',
  'Returning customers',
  'VIP customers',
  'Wholesale only',
  'Referred',
];

function toDateInput(d) {
  if (!d) return '';
  if (typeof d === 'string') return d.length >= 10 ? d.slice(0, 10) : '';
  if (d instanceof Date && !Number.isNaN(d.getTime())) return d.toISOString().slice(0, 10);
  return '';
}

function defaultsFrom(discount) {
  if (!discount) return EMPTY;
  return {
    code: discount.code ?? '',
    name: discount.name ?? '',
    type: discount.type || 'percentage',
    value: discount.value != null ? Number(discount.value) : 0,
    minimum_order: discount.minimum_order != null ? Number(discount.minimum_order) : 0,
    usage_limit: discount.usage_limit ?? '',
    customer_segment: discount.customer_segment || 'All customers',
    start_date: toDateInput(discount.start_date),
    expiry_date: toDateInput(discount.expiry_date),
    applies_to: discount.applies_to || 'all',
    combinable: !!discount.combinable,
    channels: discount.channels || { storefront: true, pos: true, wholesale: false },
    is_active: !!discount.is_active,
    description: discount.description ?? '',
  };
}

/**
 * `clean()` strips empty strings so the API sees `undefined` for optional
 * fields, which the zod schema then treats as "not present" rather than
 * "explicit empty". For nullable identifiers like the dates, edits need to
 * be able to clear a previous value — see `prepare()` below.
 */
function clean(values) {
  const out = {};
  for (const [k, v] of Object.entries(values)) {
    if (v === '' || v === null || v === undefined) continue;
    out[k] = v;
  }
  return out;
}

function randomCode() {
  const w = ['SAVE', 'HELLO', 'THANKS', 'FRESH', 'TREAT', 'SPRING', 'WELCOME', 'BREW', 'BOOST'];
  return w[Math.floor(Math.random() * w.length)] + Math.floor(Math.random() * 90 + 10);
}

export function DiscountEditorPage({ discount, onCancel, onSave, onDelete, saving, deleting }) {
  const isEdit = !!discount;
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);

  const {
    register,
    handleSubmit,
    control,
    watch,
    setValue,
    formState: { errors, isDirty },
  } = useForm({
    resolver: zodResolver(isEdit ? DiscountCodeUpdateSchema : DiscountCodeCreateSchema),
    defaultValues: defaultsFrom(discount),
  });

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, []);

  const values = watch();
  const tt = DISCOUNT_TYPES[values.type] || DISCOUNT_TYPES.percentage;

  // Live cart preview maths — matches the design's example cart.
  const previewSubtotal = 80;
  const discountAmt = useMemo(() => {
    const v = Number(values.value) || 0;
    if (values.type === 'percentage') return Math.round(previewSubtotal * (v / 100) * 100) / 100;
    if (values.type === 'fixed') return Math.min(previewSubtotal, v);
    if (values.type === 'free_shipping') return 7.95;
    return 0;
  }, [values.type, values.value]);
  const total = Math.max(0, previewSubtotal - discountAmt);

  // Drops blank optional fields but converts blank dates to explicit null on
  // edit so the user can clear a previously-set date.
  const prepare = (vals) => {
    const out = clean(vals);
    if (isEdit) {
      if (vals.start_date === '' && discount?.start_date) out.start_date = null;
      if (vals.expiry_date === '' && discount?.expiry_date) out.expiry_date = null;
      if (vals.usage_limit === '' && discount?.usage_limit != null) out.usage_limit = null;
    }
    return out;
  };

  const saveAsDraft = handleSubmit(async (vals) => {
    await onSave(prepare({ ...vals, is_active: false }));
  });
  const saveAndActivate = handleSubmit(async (vals) => {
    await onSave(prepare({ ...vals, is_active: true }));
  });

  const goBack = () => {
    if (isDirty) setConfirmCancel(true);
    else onCancel();
  };

  return (
    <div className="px-5 pb-12">
      {/* Sticky header */}
      <div className="sticky top-0 z-10 -mx-5 px-5 bg-slate-100/85 backdrop-blur-md border-b border-slate-200/70">
        <div className="py-3 flex items-center gap-3 flex-wrap">
          <button
            type="button"
            onClick={goBack}
            className="w-9 h-9 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center text-slate-700"
            aria-label="Back"
          >
            <I.arrowLeft size={15} />
          </button>
          <div className="min-w-0 flex-1">
            <nav className="flex items-center gap-1.5 text-xs text-slate-500">
              <button type="button" onClick={goBack} className="hover:text-slate-900">
                Discounts
              </button>
              <I.chevRight size={11} className="text-slate-300" />
              <span className="text-slate-900 font-medium truncate">
                {isEdit ? values.code || discount.code : 'New discount'}
              </span>
            </nav>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight mt-0.5">
              {isEdit ? 'Edit discount' : 'Create discount'}
            </h1>
          </div>

          <div className="flex items-center gap-2 ml-auto">
            {isDirty && (
              <span className="text-[11px] text-amber-700 bg-amber-50 px-2 py-1 rounded-md font-medium flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500" /> Unsaved
              </span>
            )}
            {isEdit && (
              <Button
                size="md"
                variant="ghost"
                type="button"
                className="text-red-600 hover:bg-red-50"
                onClick={() => setConfirmDel(true)}
                disabled={saving || deleting}
              >
                <I.trash size={13} /> Delete
              </Button>
            )}
            <Button size="md" variant="outline" type="button" onClick={goBack} disabled={saving}>
              Cancel
            </Button>
            <Button size="md" variant="outline" type="button" onClick={saveAsDraft} disabled={saving}>
              {saving ? 'Saving…' : 'Save as draft'}
            </Button>
            <Button
              size="md"
              variant="primary"
              type="button"
              onClick={saveAndActivate}
              disabled={saving || !values.code}
            >
              {saving ? 'Saving…' : 'Save & activate'}
            </Button>
          </div>
        </div>
      </div>

      <form className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-5 mt-5">
        {/* LEFT — form */}
        <div className="space-y-4 min-w-0">
          {/* Discount details */}
          <Card className="p-5">
            <SectionH title="Discount details" sub="The customer-facing code and what it does." />
            <div className="space-y-4">
              <div>
                <Label className="mb-1.5 block">
                  Code <span className="text-red-500">*</span>
                </Label>
                <div className="flex items-center gap-2">
                  <Input
                    placeholder="WELCOME10"
                    className="font-mono text-base font-bold tracking-wider"
                    {...register('code', {
                      onChange: (e) => {
                        const next = e.target.value.toUpperCase().replace(/\s+/g, '');
                        if (next !== e.target.value) {
                          setValue('code', next, { shouldDirty: true, shouldValidate: true });
                        }
                      },
                    })}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() =>
                      setValue('code', randomCode(), { shouldDirty: true, shouldValidate: true })
                    }
                  >
                    <I.refresh size={13} /> Generate
                  </Button>
                </div>
                <FieldError msg={errors.code?.message} />
                <p className="text-[11px] text-slate-400 mt-1.5">
                  Customers enter this at checkout. Case-insensitive.
                </p>
              </div>

              <div>
                <Label className="mb-1.5 block">
                  Display name <span className="text-slate-400 font-normal">(internal)</span>
                </Label>
                <Input placeholder="e.g. Welcome — 10% off" {...register('name')} />
                <FieldError msg={errors.name?.message} />
              </div>

              <div>
                <Label className="mb-1.5 block">Discount type</Label>
                <Controller
                  control={control}
                  name="type"
                  render={({ field }) => (
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                      {Object.entries(DISCOUNT_TYPES).map(([k, v]) => {
                        const Ic = I[v.icon] || I.tag;
                        const active = field.value === k;
                        return (
                          <button
                            key={k}
                            type="button"
                            onClick={() => field.onChange(k)}
                            className={cn(
                              'text-left p-3 rounded-lg border transition-colors',
                              active
                                ? 'border-slate-900 bg-slate-50'
                                : 'border-slate-200 hover:border-slate-300',
                            )}
                          >
                            <Ic size={16} className={active ? 'text-slate-900' : 'text-slate-500'} />
                            <p className="text-xs font-semibold text-slate-900 mt-1.5">{v.label}</p>
                          </button>
                        );
                      })}
                    </div>
                  )}
                />
              </div>

              {values.type === 'percentage' || values.type === 'fixed' ? (
                <div>
                  <Label className="mb-1.5 block">
                    Value <span className="text-red-500">*</span>
                  </Label>
                  <div className="relative max-w-xs">
                    {values.type === 'fixed' && (
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-mono text-xs">
                        $
                      </span>
                    )}
                    <Input
                      type="number"
                      min="0"
                      step="0.01"
                      className={cn(
                        'font-mono',
                        values.type === 'fixed' && 'pl-7',
                        values.type === 'percentage' && 'pr-8',
                      )}
                      {...register('value')}
                    />
                    {values.type === 'percentage' && (
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 font-mono text-xs">
                        %
                      </span>
                    )}
                  </div>
                  <FieldError msg={errors.value?.message} />
                </div>
              ) : (
                <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3 text-xs text-slate-600">
                  <span className="font-semibold text-slate-900">
                    {values.type === 'free_shipping' ? 'No value needed' : 'Buy 1, get 1'}.
                  </span>{' '}
                  {values.type === 'free_shipping'
                    ? 'Customers get free standard shipping when this code is applied at checkout.'
                    : 'Customers get the second matching item free. Product targeting comes in a later release.'}
                </div>
              )}
            </div>
          </Card>

          {/* Requirements */}
          <Card className="p-5">
            <SectionH title="Requirements" sub="Optional rules customers must meet." />
            <div className="space-y-4 max-w-md">
              <div>
                <Label className="mb-1.5 block">Minimum order amount (AUD)</Label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-mono text-xs">
                    $
                  </span>
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="0"
                    className="font-mono pl-7"
                    {...register('minimum_order')}
                  />
                </div>
                <p className="text-[11px] text-slate-400 mt-1.5">Leave at 0 for no minimum.</p>
                <FieldError msg={errors.minimum_order?.message} />
              </div>
              <div>
                <Label className="mb-1.5 block">Usage limit (total)</Label>
                <Input
                  type="number"
                  min="0"
                  placeholder="Unlimited"
                  className="font-mono"
                  {...register('usage_limit')}
                />
                <p className="text-[11px] text-slate-400 mt-1.5">
                  Cap total redemptions across all customers.
                </p>
                <FieldError msg={errors.usage_limit?.message} />
              </div>
            </div>
          </Card>

          {/* Audience */}
          <Card className="p-5">
            <SectionH title="Customer eligibility" sub="Who can use this code." />
            <Controller
              control={control}
              name="customer_segment"
              render={({ field }) => (
                <div className="space-y-2 max-w-md">
                  {CUSTOMER_AUDIENCES.map((seg) => {
                    const active = field.value === seg;
                    return (
                      <button
                        key={seg}
                        type="button"
                        onClick={() => field.onChange(seg)}
                        className={cn(
                          'w-full text-left flex items-center gap-3 p-3 rounded-lg border transition-colors',
                          active ? 'border-slate-900 bg-slate-50' : 'border-slate-200 hover:border-slate-300',
                        )}
                      >
                        <span
                          className={cn(
                            'w-4 h-4 rounded-full border-2 flex items-center justify-center',
                            active ? 'border-slate-900 bg-slate-900' : 'border-slate-300',
                          )}
                        >
                          {active && <span className="block w-1.5 h-1.5 rounded-full bg-white" />}
                        </span>
                        <span className="text-sm text-slate-900">{seg}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            />
          </Card>

          {/* Schedule */}
          <Card className="p-5">
            <SectionH title="Schedule" sub="When the discount becomes available." />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-w-lg">
              <div>
                <Label className="mb-1.5 block">Starts</Label>
                <Input type="date" {...register('start_date')} />
                <FieldError msg={errors.start_date?.message} />
              </div>
              <div>
                <Label className="mb-1.5 block">
                  Expires <span className="text-slate-400 font-normal">(optional)</span>
                </Label>
                <Input type="date" {...register('expiry_date')} />
                <FieldError msg={errors.expiry_date?.message} />
              </div>
            </div>
            <div className="mt-3 max-w-md">
              <Controller
                control={control}
                name="combinable"
                render={({ field }) => (
                  <Checkbox
                    checked={!!field.value}
                    onCheckedChange={field.onChange}
                    label="Can be combined with other discounts"
                  />
                )}
              />
            </div>
          </Card>

          {/* Channels */}
          <Card className="p-5">
            <SectionH title="Where it applies" sub="Toggle the channels this code is valid on." />
            <Controller
              control={control}
              name="channels"
              render={({ field }) => {
                const ch = field.value || {};
                const set = (k, v) => field.onChange({ ...ch, [k]: v });
                return (
                  <div className="space-y-2.5">
                    <ChannelRow
                      icon={I.store}
                      label="Storefront checkout"
                      desc="Customers enter the code at the online checkout."
                      on={!!ch.storefront}
                      onChange={(v) => set('storefront', v)}
                    />
                    <ChannelRow
                      icon={I.printer}
                      label="Point of sale"
                      desc="Staff can apply the code at the counter."
                      on={!!ch.pos}
                      onChange={(v) => set('pos', v)}
                    />
                    <ChannelRow
                      icon={I.building}
                      label="Wholesale portal"
                      desc="Visible to logged-in wholesale customers only."
                      on={!!ch.wholesale}
                      onChange={(v) => set('wholesale', v)}
                    />
                  </div>
                );
              }}
            />
          </Card>
        </div>

        {/* RIGHT — sticky cart preview + summary */}
        <aside>
          <div className="lg:sticky lg:top-24 space-y-4">
            <Card className="p-0 overflow-hidden">
              <div className="px-4 py-2.5 border-b border-slate-100 bg-slate-50/60">
                <p className="text-[10px] font-mono uppercase tracking-wider text-slate-500">Cart preview</p>
              </div>
              <div className="p-4">
                <div className="space-y-1.5 text-[12px]">
                  <CartLine name="House Blend 1kg" qty="×1" v={58} />
                  <CartLine name="Cold brew bottle" qty="×1" v={8} />
                  <CartLine name="Travel cup 12oz" qty="×1" v={42} />
                </div>
                <div className="border-t border-slate-100 mt-2 pt-2 space-y-1 text-[12px]">
                  <CartTotalLine label="Subtotal" v={previewSubtotal} />
                  {values.code && discountAmt > 0 && (
                    <CartTotalLine
                      label={
                        <>
                          Discount{' '}
                          <span className="font-mono text-[10px] bg-slate-100 px-1.5 py-0.5 rounded ml-1">
                            {values.code}
                          </span>
                        </>
                      }
                      v={-discountAmt}
                      positive
                    />
                  )}
                  <div className="flex justify-between font-bold text-[14px] pt-2 mt-1 border-t border-slate-200">
                    <span>Total AUD</span>
                    <span className="font-mono tabular-nums">${total.toFixed(2)}</span>
                  </div>
                </div>
              </div>
            </Card>

            <Card className="p-4">
              <p className="text-[10px] font-mono uppercase tracking-wider text-slate-500 mb-2">Summary</p>
              <SummaryRow
                label="Code"
                value={
                  values.code ? (
                    <span className="font-mono font-bold">{values.code}</span>
                  ) : (
                    <span className="text-slate-300">—</span>
                  )
                }
              />
              <SummaryRow label="Type" value={tt?.label || '—'} />
              <SummaryRow label="Value" value={tt ? tt.fmt(values.value) : '—'} />
              <SummaryRow
                label="Min order"
                value={
                  Number(values.minimum_order) > 0 ? `$${Number(values.minimum_order).toFixed(2)}` : 'None'
                }
              />
              <SummaryRow label="Audience" value={values.customer_segment || 'All customers'} />
              <SummaryRow
                label="Usage limit"
                value={
                  values.usage_limit ? `${Number(values.usage_limit).toLocaleString()} max` : 'Unlimited'
                }
              />
              <SummaryRow
                label="Channels"
                value={
                  [
                    values.channels?.storefront && 'Online',
                    values.channels?.pos && 'POS',
                    values.channels?.wholesale && 'Wholesale',
                  ]
                    .filter(Boolean)
                    .join(' · ') || 'None'
                }
              />
            </Card>

            <Card className="p-4">
              <p className="text-[10px] font-mono uppercase tracking-wider text-slate-500 mb-2">Status</p>
              <Badge tone={values.is_active ? 'green' : 'amber'} size="md">
                <span
                  className={cn(
                    'w-1.5 h-1.5 rounded-full',
                    values.is_active ? 'bg-emerald-500' : 'bg-amber-500',
                  )}
                />{' '}
                {values.is_active ? 'Active' : 'Draft'}
              </Badge>
              <p className="text-[11px] text-slate-500 mt-2">
                Drafts are not redeemable; activate when you&rsquo;re ready to publish.
              </p>
            </Card>
          </div>
        </aside>
      </form>

      <ConfirmModal
        open={confirmCancel}
        onClose={() => setConfirmCancel(false)}
        onConfirm={() => {
          setConfirmCancel(false);
          onCancel();
        }}
        title="Discard changes?"
        description="You have unsaved changes."
        confirmLabel="Discard"
        tone="amber"
      />
      <ConfirmModal
        open={confirmDel}
        busy={deleting}
        onClose={() => setConfirmDel(false)}
        onConfirm={async () => {
          await onDelete(discount.id);
          setConfirmDel(false);
        }}
        title="Delete this discount?"
        description="Existing redemptions will keep their data, but the code can no longer be used."
        confirmLabel="Delete"
        tone="red"
      />
    </div>
  );
}

// ── Helpers ──────────────────────────────────────────────────────────
function SectionH({ title, sub }) {
  return (
    <div className="mb-4">
      <p className="text-sm font-semibold text-slate-900">{title}</p>
      {sub && <p className="text-xs text-slate-500 mt-0.5">{sub}</p>}
    </div>
  );
}

function ChannelRow({ icon: Ic, label, desc, on, onChange }) {
  return (
    <div className="flex items-start gap-3 p-3 rounded-lg border border-slate-200">
      <div
        className={cn(
          'w-8 h-8 rounded-md flex items-center justify-center shrink-0',
          on ? 'bg-slate-100 text-slate-700' : 'bg-slate-50 text-slate-300',
        )}
      >
        <Ic size={14} />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-slate-900">{label}</p>
        <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">{desc}</p>
      </div>
      <Switch checked={on} onCheckedChange={onChange} />
    </div>
  );
}

function SummaryRow({ label, value }) {
  return (
    <div className="flex items-center justify-between gap-3 py-1.5 border-b border-slate-100 last:border-0">
      <span className="text-[11px] text-slate-500">{label}</span>
      <span className="text-xs font-medium text-slate-900 text-right truncate">{value}</span>
    </div>
  );
}

function CartLine({ name, qty, v }) {
  return (
    <div className="flex justify-between gap-3 text-slate-700">
      <span className="truncate">
        {name} <span className="text-slate-400 font-mono text-[10px]">{qty}</span>
      </span>
      <span className="font-mono tabular-nums">${v.toFixed(2)}</span>
    </div>
  );
}

function CartTotalLine({ label, v, positive }) {
  return (
    <div className="flex justify-between text-slate-600">
      <span>{label}</span>
      <span className={cn('font-mono tabular-nums', positive && 'text-emerald-600')}>
        {v < 0 ? '−' : ''}${Math.abs(v).toFixed(2)}
      </span>
    </div>
  );
}

function FieldError({ msg }) {
  if (!msg) return null;
  return <p className="mt-1 text-xs text-red-500">{msg}</p>;
}

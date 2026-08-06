import { useEffect, useMemo, useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { UnsavedChangesGuard } from '@/lib/UnsavedChangesGuard';
import { DiscountCodeCreateSchema, DiscountCodeUpdateSchema } from '@elvera/shared';
import { cn } from '@/lib/cn';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { I } from '@/components/ui/icon';
import { useAuth } from '@/lib/auth';
import { useProducts, flattenProducts } from '@/lib/queries/product';
import { useCategories } from '@/lib/queries/category';
import { useDiscountCodes, flattenDiscountCodes } from '@/lib/queries/discount-code';
import { ConfirmModal } from '@/components/ui/confirm-modal';
import { DISCOUNT_TYPES } from './DiscountsList';
import { TagInput } from '../products/TagInput';
import { SUGGESTED_TAGS } from '../products/constants';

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
  scope_product_ids: [],
  scope_category_ids: [],
  scope_tags: [],
  gift_product_ids: [],
  gift_quantity: 1,
  eligible_customer_emails: [],
  per_customer_rule: 'unlimited',
  per_customer_window_days: '',
  per_customer_window_orders: '',
  combinable: false,
  combine_mode: 'none',
  excluded_code_ids: [],
  trigger: 'manual',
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
    scope_product_ids: Array.isArray(discount.scope_product_ids) ? discount.scope_product_ids : [],
    scope_category_ids: Array.isArray(discount.scope_category_ids) ? discount.scope_category_ids : [],
    scope_tags: Array.isArray(discount.scope_tags) ? discount.scope_tags : [],
    gift_product_ids: Array.isArray(discount.gift_product_ids) ? discount.gift_product_ids : [],
    gift_quantity: discount.gift_quantity != null ? Number(discount.gift_quantity) : 1,
    eligible_customer_emails: Array.isArray(discount.eligible_customer_emails)
      ? discount.eligible_customer_emails
      : [],
    per_customer_rule: ['unlimited', 'once_per_customer', 'once_per_n_days', 'once_per_n_orders'].includes(
      discount.per_customer_rule,
    )
      ? discount.per_customer_rule
      : 'unlimited',
    per_customer_window_days: discount.per_customer_window_days ?? '',
    per_customer_window_orders: discount.per_customer_window_orders ?? '',
    combinable: !!discount.combinable,
    combine_mode:
      discount.combine_mode === 'none' ||
      discount.combine_mode === 'all' ||
      discount.combine_mode === 'except'
        ? discount.combine_mode
        : discount.combinable
          ? 'all'
          : 'none',
    excluded_code_ids: Array.isArray(discount.excluded_code_ids) ? discount.excluded_code_ids : [],
    trigger: discount.trigger === 'automatic' ? 'automatic' : 'manual',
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
  const { currentWorkspace } = useAuth();
  const workspaceId = currentWorkspace?.id;

  const productsQ = useProducts(workspaceId, { limit: 200 });
  const products = useMemo(() => flattenProducts(productsQ), [productsQ]);
  const categoriesQ = useCategories(workspaceId);
  const categories = categoriesQ.data || [];

  // Other discount codes in this workspace, used by the "Exclude these
  // codes" picker. The current code is filtered out so it can't list
  // itself as a mutual exclusion.
  const allDiscountsQ = useDiscountCodes(workspaceId, { limit: 200 });
  const otherDiscounts = useMemo(() => {
    const list = flattenDiscountCodes(allDiscountsQ);
    return discount?.id ? list.filter((d) => d.id !== discount.id) : list;
  }, [allDiscountsQ, discount?.id]);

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
    // free_gift doesn't reduce the cart subtotal; it adds a $0 line.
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

  // On validation failure: toast a summary and pull the user to the first
  // errored field so they don't have to hunt for the red message buried at
  // the bottom of a tall form. Works for both register'd inputs (Code,
  // Name) and Controller-driven fields (the radios pick up via their
  // FieldError container's data-field marker).
  const onInvalid = (errs) => {
    const keys = Object.keys(errs);
    const count = keys.length;
    if (!count) return;
    toast.error(`Please fix ${count} issue${count === 1 ? '' : 's'} before saving`);
    const first = keys[0];
    let el = document.querySelector(`[name="${first}"]`);
    if (!el) el = document.querySelector(`[data-field="${first}"]`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      if (typeof el.focus === 'function') el.focus({ preventScroll: true });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const saveAsDraft = handleSubmit(async (vals) => {
    await onSave(prepare({ ...vals, is_active: false }));
  }, onInvalid);
  const saveAndActivate = handleSubmit(async (vals) => {
    await onSave(prepare({ ...vals, is_active: true }));
  }, onInvalid);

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
              {/* Trigger — fundamental switch between "code at checkout" and
                  "applies automatically." Sits at the top because it changes
                  how every other field reads. */}
              <div>
                <Label className="mb-1.5 block">How is it triggered?</Label>
                <Controller
                  control={control}
                  name="trigger"
                  render={({ field }) => (
                    <TriggerPicker value={field.value || 'manual'} onChange={field.onChange} />
                  )}
                />
                <FieldError msg={errors.trigger?.message} />
              </div>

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
                  {values.trigger === 'automatic'
                    ? 'Internal label — customers never see or type this. Used in reports.'
                    : 'Customers enter this at checkout. Case-insensitive.'}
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
                    <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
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
              ) : values.type === 'free_gift' ? (
                <div data-field="gift_product_ids" tabIndex={-1} className="focus:outline-none">
                  <GiftFields
                    products={products}
                    selected={values.gift_product_ids || []}
                    onChangeSelected={(ids) =>
                      setValue('gift_product_ids', ids, { shouldDirty: true, shouldValidate: true })
                    }
                    quantity={values.gift_quantity || 1}
                    onChangeQuantity={(n) =>
                      setValue('gift_quantity', n, { shouldDirty: true, shouldValidate: true })
                    }
                    threshold={values.minimum_order}
                    giftError={errors.gift_product_ids?.message}
                  />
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

          {/* Scope — what this discount applies to */}
          <Card className="p-5" data-field="applies_to" tabIndex={-1}>
            <SectionH
              title="Scope"
              sub="Apply this discount to your whole catalogue, or restrict it to specific products, categories or tags."
            />
            <Controller
              control={control}
              name="applies_to"
              render={({ field: scopeField }) => (
                <ScopeSection
                  appliesTo={scopeField.value || 'all'}
                  onAppliesToChange={scopeField.onChange}
                  productIds={values.scope_product_ids || []}
                  setProductIds={(ids) =>
                    setValue('scope_product_ids', ids, { shouldDirty: true, shouldValidate: true })
                  }
                  categoryIds={values.scope_category_ids || []}
                  setCategoryIds={(ids) =>
                    setValue('scope_category_ids', ids, { shouldDirty: true, shouldValidate: true })
                  }
                  tags={values.scope_tags || []}
                  setTags={(t) => setValue('scope_tags', t, { shouldDirty: true, shouldValidate: true })}
                  products={products}
                  categories={categories}
                />
              )}
            />
            <FieldError msg={errors.applies_to?.message} />
            <FieldError msg={errors.scope_product_ids?.message} />
            <FieldError msg={errors.scope_category_ids?.message} />
            <FieldError msg={errors.scope_tags?.message} />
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

            {/* Manual allowlist — narrows the segment to a hand-picked list
                of customer emails. Empty = no restriction (segment alone). */}
            <div className="mt-5 pt-5 border-t border-slate-100">
              <p className="text-xs font-semibold text-slate-700 mb-1">
                Allowed customers <span className="text-slate-400 font-normal">(optional)</span>
              </p>
              <p className="text-[11px] text-slate-500 leading-relaxed mb-3">
                Restrict redemption to a hand-picked list. Empty = anyone in the segment above. Once the CRM
                is built, you’ll be able to search customers here too.
              </p>
              <Controller
                control={control}
                name="eligible_customer_emails"
                render={({ field }) => <EmailAllowlist value={field.value || []} onChange={field.onChange} />}
              />
              <FieldError msg={errors.eligible_customer_emails?.message} />
            </div>

            {/* Per-customer usage cap */}
            <div
              data-field="per_customer_rule"
              tabIndex={-1}
              className="mt-5 pt-5 border-t border-slate-100 focus:outline-none"
            >
              <p className="text-xs font-semibold text-slate-700 mb-1">Per-customer usage</p>
              <p className="text-[11px] text-slate-500 leading-relaxed mb-3">
                How often each customer can redeem this code. Enforced against confirmed (paid) orders at
                checkout.
              </p>
              <Controller
                control={control}
                name="per_customer_rule"
                render={({ field }) => (
                  <PerCustomerRulePicker
                    value={field.value || 'unlimited'}
                    onChange={field.onChange}
                    windowDays={values.per_customer_window_days}
                    onWindowDaysChange={(v) =>
                      setValue('per_customer_window_days', v, {
                        shouldDirty: true,
                        shouldValidate: true,
                      })
                    }
                    windowOrders={values.per_customer_window_orders}
                    onWindowOrdersChange={(v) =>
                      setValue('per_customer_window_orders', v, {
                        shouldDirty: true,
                        shouldValidate: true,
                      })
                    }
                  />
                )}
              />
              <FieldError msg={errors.per_customer_rule?.message} />
              <FieldError msg={errors.per_customer_window_days?.message} />
              <FieldError msg={errors.per_customer_window_orders?.message} />
            </div>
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
            <div className="mt-5 pt-5 border-t border-slate-100">
              <p className="text-xs font-semibold text-slate-700 mb-1">Combinability</p>
              <p className="text-[11px] text-slate-500 leading-relaxed mb-3">
                Control whether this code can stack with other discounts at checkout.
              </p>
              <Controller
                control={control}
                name="combine_mode"
                render={({ field }) => (
                  <CombineModeSelect
                    value={field.value || 'none'}
                    onChange={field.onChange}
                    excluded={values.excluded_code_ids || []}
                    onExcludedChange={(ids) =>
                      setValue('excluded_code_ids', ids, {
                        shouldDirty: true,
                        shouldValidate: true,
                      })
                    }
                    otherDiscounts={otherDiscounts}
                    excludedError={errors.excluded_code_ids?.message}
                  />
                )}
              />
              <FieldError msg={errors.combine_mode?.message} />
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
      <UnsavedChangesGuard
        isDirty={isDirty && !saving}
        description="You have unsaved changes to this discount. Leaving now will discard them."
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

// ─── Scope picker ──────────────────────────────────────────────────
// A 2x2 radio of "All / Products / Categories / Tags" plus the picker for
// whichever scope is selected. Selections for the inactive scopes are kept
// in form state (so toggling back doesn't lose them) but are ignored at
// apply-time by the shared `isProductEligibleForDiscount` helper.

const SCOPE_OPTIONS = [
  { id: 'all', label: 'All products', desc: 'Discount applies to every line in the cart.' },
  { id: 'product', label: 'Specific products', desc: 'Pick products from your catalogue.' },
  { id: 'category', label: 'Specific categories', desc: 'Pick one or more categories.' },
  { id: 'tag', label: 'Specific tags', desc: 'Match by Shopify-style product tags.' },
];

function ScopeSection({
  appliesTo,
  onAppliesToChange,
  productIds,
  setProductIds,
  categoryIds,
  setCategoryIds,
  tags,
  setTags,
  products,
  categories,
}) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {SCOPE_OPTIONS.map((opt) => {
          const active = opt.id === appliesTo;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => onAppliesToChange(opt.id)}
              className={cn(
                'text-left flex items-start gap-3 p-3 rounded-lg border transition-colors',
                active ? 'border-slate-900 bg-slate-50' : 'border-slate-200 hover:border-slate-300',
              )}
            >
              <span
                className={cn(
                  'w-4 h-4 mt-0.5 rounded-full border-2 flex items-center justify-center shrink-0',
                  active ? 'border-slate-900 bg-slate-900' : 'border-slate-300',
                )}
              >
                {active && <span className="block w-1.5 h-1.5 rounded-full bg-white" />}
              </span>
              <span className="min-w-0">
                <span className="text-sm font-medium text-slate-900 block">{opt.label}</span>
                <span className="text-[11px] text-slate-500 leading-relaxed">{opt.desc}</span>
              </span>
            </button>
          );
        })}
      </div>

      {appliesTo === 'product' && (
        <ProductPicker products={products} selected={productIds} onChange={setProductIds} />
      )}
      {appliesTo === 'category' && (
        <CategoryPicker categories={categories} selected={categoryIds} onChange={setCategoryIds} />
      )}
      {appliesTo === 'tag' && (
        <div>
          <Label className="mb-1.5 block text-xs">Tags</Label>
          <TagInput value={tags} onChange={setTags} suggestions={SUGGESTED_TAGS} />
          <p className="text-[11px] text-slate-400 mt-1.5">
            Products carrying any of these tags qualify. Case-insensitive.
          </p>
        </div>
      )}
    </div>
  );
}

function ProductPicker({ products, selected, onChange, label = 'Products' }) {
  const [q, setQ] = useState('');
  const sel = new Set(selected);
  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return products;
    return products.filter((p) => `${p.name || ''} ${p.sku || ''}`.toLowerCase().includes(needle));
  }, [products, q]);
  const toggle = (id) => {
    const next = new Set(sel);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onChange([...next]);
  };
  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <Label className="text-xs">
          {label} ({selected.length} selected)
        </Label>
        {selected.length > 0 && (
          <button
            type="button"
            onClick={() => onChange([])}
            className="text-[11px] text-slate-500 hover:text-slate-900"
          >
            Clear
          </button>
        )}
      </div>
      <div className="relative mb-2">
        <I.search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search by name or SKU…"
          className="pl-8 h-9"
        />
      </div>
      <div className="max-h-64 overflow-y-auto rounded-lg border border-slate-200 bg-white divide-y divide-slate-100">
        {filtered.length === 0 ? (
          <p className="px-3 py-4 text-xs text-slate-400 text-center">No products match.</p>
        ) : (
          filtered.map((p) => {
            const on = sel.has(p.id);
            return (
              <label
                key={p.id}
                className="flex items-center gap-3 px-3 py-2 text-sm hover:bg-slate-50 cursor-pointer"
              >
                <input type="checkbox" checked={on} onChange={() => toggle(p.id)} className="rounded" />
                <span className="flex-1 truncate text-slate-900">{p.name}</span>
                <span className="font-mono text-[11px] text-slate-500 truncate max-w-[120px]">
                  {p.sku || '—'}
                </span>
                <span className="font-mono text-xs text-slate-500 w-16 text-right tabular-nums">
                  ${Number(p.price || 0).toFixed(2)}
                </span>
              </label>
            );
          })
        )}
      </div>
    </div>
  );
}

function CategoryPicker({ categories, selected, onChange }) {
  const sel = new Set(selected);
  const toggle = (id) => {
    const next = new Set(sel);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onChange([...next]);
  };
  return (
    <div>
      <Label className="mb-1.5 block text-xs">Categories ({selected.length} selected)</Label>
      {categories.length === 0 ? (
        <p className="px-3 py-3 text-xs text-slate-400 text-center border border-dashed border-slate-200 rounded-lg">
          No categories defined. Add them on the Products page.
        </p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {categories.map((c) => {
            const on = sel.has(c.id);
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => toggle(c.id)}
                className={cn(
                  'inline-flex items-center gap-1.5 h-8 px-3 rounded-md text-xs font-medium border transition-colors',
                  on
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300',
                )}
              >
                {on ? <I.check size={11} /> : null}
                {c.name}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ─── Email allowlist (manual customer eligibility) ─────────────────
// Chip input for arbitrary emails plus a paste-friendly text fallback —
// supports comma- or newline-separated bulk paste. v1 stores plain emails;
// when CRM lands, this widens to a search-from-customers component.

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function EmailAllowlist({ value, onChange }) {
  const [input, setInput] = useState('');
  const list = Array.isArray(value) ? value : [];

  const addMany = (raw) => {
    const tokens = String(raw)
      .split(/[\s,;]+/)
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);
    if (tokens.length === 0) return false;

    const next = [...list];
    const dup = new Set(next);
    let added = 0;
    let invalid = 0;
    for (const t of tokens) {
      if (dup.has(t)) continue;
      if (!EMAIL_RE.test(t)) {
        invalid += 1;
        continue;
      }
      next.push(t);
      dup.add(t);
      added += 1;
    }
    if (added > 0) onChange(next);
    if (invalid > 0 && added === 0) return false;
    return true;
  };

  const remove = (email) => onChange(list.filter((e) => e !== email));

  return (
    <div>
      <div
        className="flex items-center gap-1.5 flex-wrap min-h-[40px] px-2 py-1.5 rounded-lg border border-slate-200 bg-white focus-within:border-slate-400 focus-within:ring-2 focus-within:ring-slate-900/10 cursor-text"
        onClick={(e) => {
          const inp = e.currentTarget.querySelector('input');
          if (inp) inp.focus();
        }}
      >
        {list.map((email) => (
          <span
            key={email}
            className="inline-flex items-center gap-1 h-6 pl-2 pr-1 rounded-md text-[11px] font-medium bg-slate-100 text-slate-700"
          >
            <I.mail size={10} className="text-slate-400" />
            {email}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                remove(email);
              }}
              className="w-4 h-4 rounded inline-flex items-center justify-center hover:bg-black/10"
              aria-label={`Remove ${email}`}
            >
              <I.x size={9} />
            </button>
          </span>
        ))}
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ',' || e.key === ' ' || e.key === ';') {
              e.preventDefault();
              if (addMany(input)) setInput('');
            } else if (e.key === 'Backspace' && !input && list.length > 0) {
              remove(list[list.length - 1]);
            }
          }}
          onPaste={(e) => {
            const text = (e.clipboardData || window.clipboardData)?.getData('text');
            if (text && /[\s,;]/.test(text)) {
              e.preventDefault();
              if (addMany(text)) setInput('');
            }
          }}
          onBlur={() => {
            if (input && addMany(input)) setInput('');
          }}
          type="email"
          placeholder={list.length === 0 ? 'Add emails — Enter, comma, or paste a list…' : ''}
          className="flex-1 min-w-[160px] h-7 px-1 text-sm outline-none bg-transparent placeholder:text-slate-400"
        />
      </div>
      <p className="text-[11px] text-slate-400 mt-1.5">
        {list.length === 0
          ? 'No restriction — anyone in the segment above can redeem.'
          : `${list.length} customer${list.length === 1 ? '' : 's'} allowed`}
        {list.length > 0 ? (
          <>
            {' · '}
            <button
              type="button"
              onClick={() => onChange([])}
              className="text-slate-500 hover:text-slate-900 underline"
            >
              Clear list
            </button>
          </>
        ) : null}
      </p>
    </div>
  );
}

// ─── Per-customer usage rule ───────────────────────────────────────
// 4 stacked radios — Unlimited, Once per customer, Once every X days,
// Once every X orders. The window inputs only appear for their rule and
// must be > 0 (enforced by the shared zod schema).

const PER_CUSTOMER_OPTIONS = [
  { id: 'unlimited', label: 'Unlimited', desc: 'No per-customer cap.' },
  {
    id: 'once_per_customer',
    label: 'Once per customer',
    desc: 'Each customer can redeem this code only once, ever.',
  },
  {
    id: 'once_per_n_days',
    label: 'Once every X days',
    desc: 'Customer can redeem again after the window passes.',
  },
  {
    id: 'once_per_n_orders',
    label: 'Once every X orders',
    desc: 'Allowed again after the customer places another N orders.',
  },
];

function PerCustomerRulePicker({
  value,
  onChange,
  windowDays,
  onWindowDaysChange,
  windowOrders,
  onWindowOrdersChange,
}) {
  return (
    <div className="space-y-2">
      {PER_CUSTOMER_OPTIONS.map((opt) => {
        const active = value === opt.id;
        return (
          <div
            key={opt.id}
            className={cn(
              'rounded-lg border transition-colors',
              active ? 'border-slate-900 bg-slate-50' : 'border-slate-200',
            )}
          >
            <button
              type="button"
              onClick={() => onChange(opt.id)}
              className="w-full text-left flex items-start gap-3 p-3"
            >
              <span
                className={cn(
                  'w-4 h-4 mt-0.5 rounded-full border-2 flex items-center justify-center shrink-0',
                  active ? 'border-slate-900 bg-slate-900' : 'border-slate-300',
                )}
              >
                {active && <span className="block w-1.5 h-1.5 rounded-full bg-white" />}
              </span>
              <span className="min-w-0">
                <span className="text-sm font-medium text-slate-900 block">{opt.label}</span>
                <span className="text-[11px] text-slate-500 leading-relaxed">{opt.desc}</span>
              </span>
            </button>

            {active && opt.id === 'once_per_n_days' && (
              <div className="px-3 pb-3 pl-9">
                <div className="inline-flex items-center gap-2 text-xs text-slate-700">
                  <span>Once every</span>
                  <Input
                    type="number"
                    min="1"
                    max="3650"
                    placeholder="30"
                    value={windowDays ?? ''}
                    onChange={(e) => onWindowDaysChange(e.target.value === '' ? '' : Number(e.target.value))}
                    className="h-8 w-20 font-mono"
                  />
                  <span>days</span>
                </div>
              </div>
            )}

            {active && opt.id === 'once_per_n_orders' && (
              <div className="px-3 pb-3 pl-9">
                <div className="inline-flex items-center gap-2 text-xs text-slate-700">
                  <span>Once every</span>
                  <Input
                    type="number"
                    min="1"
                    max="1000"
                    placeholder="5"
                    value={windowOrders ?? ''}
                    onChange={(e) =>
                      onWindowOrdersChange(e.target.value === '' ? '' : Number(e.target.value))
                    }
                    className="h-8 w-20 font-mono"
                  />
                  <span>orders</span>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ─── Trigger picker ────────────────────────────────────────────────
// Manual (customer types the code) vs automatic (checkout applies the
// code itself when conditions are met). The fundamental switch — sits
// at the top of the editor because it changes how everything else reads.

const TRIGGER_OPTIONS = [
  {
    id: 'manual',
    label: 'Code at checkout',
    desc: 'Customer must enter the code to redeem.',
    icon: 'tag',
  },
  {
    id: 'automatic',
    label: 'Automatic',
    desc: 'Applies itself when the cart qualifies — no code needed.',
    icon: 'sparkle',
  },
];

function TriggerPicker({ value, onChange }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
      {TRIGGER_OPTIONS.map((opt) => {
        const Ic = I[opt.icon] || I.tag;
        const active = value === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => onChange(opt.id)}
            className={cn(
              'text-left flex items-start gap-3 p-3 rounded-lg border transition-colors',
              active ? 'border-slate-900 bg-slate-50' : 'border-slate-200 hover:border-slate-300',
            )}
          >
            <span
              className={cn(
                'w-9 h-9 rounded-md flex items-center justify-center shrink-0',
                active ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-500',
              )}
            >
              <Ic size={15} />
            </span>
            <span className="min-w-0">
              <span className="text-sm font-medium text-slate-900 block">{opt.label}</span>
              <span className="text-[11px] text-slate-500 leading-relaxed">{opt.desc}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

// ─── Combine-mode select ───────────────────────────────────────────
// 3-option radio + a conditional picker when "except" is chosen. The
// picker lists other discount codes in the workspace so the merchant
// can mark this code as mutually exclusive with specific codes.

const COMBINE_OPTIONS = [
  { id: 'none', label: 'Don’t combine', desc: 'Customer can apply only this code at checkout.' },
  { id: 'all', label: 'Combine with any', desc: 'Stacks with any other combinable code.' },
  {
    id: 'except',
    label: 'Combine, except…',
    desc: 'Stacks with most codes, but block specific ones below.',
  },
];

function CombineModeSelect({ value, onChange, excluded, onExcludedChange, otherDiscounts, excludedError }) {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        {COMBINE_OPTIONS.map((opt) => {
          const active = value === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChange(opt.id)}
              className={cn(
                'text-left flex items-start gap-2 p-3 rounded-lg border transition-colors',
                active ? 'border-slate-900 bg-slate-50' : 'border-slate-200 hover:border-slate-300',
              )}
            >
              <span
                className={cn(
                  'w-4 h-4 mt-0.5 rounded-full border-2 flex items-center justify-center shrink-0',
                  active ? 'border-slate-900 bg-slate-900' : 'border-slate-300',
                )}
              >
                {active && <span className="block w-1.5 h-1.5 rounded-full bg-white" />}
              </span>
              <span className="min-w-0">
                <span className="text-sm font-medium text-slate-900 block">{opt.label}</span>
                <span className="text-[11px] text-slate-500 leading-relaxed">{opt.desc}</span>
              </span>
            </button>
          );
        })}
      </div>

      {value === 'except' && (
        <DiscountCodePicker
          discounts={otherDiscounts || []}
          selected={excluded || []}
          onChange={onExcludedChange}
        />
      )}
      {excludedError ? <p className="text-xs text-red-500">{excludedError}</p> : null}
    </div>
  );
}

function DiscountCodePicker({ discounts, selected, onChange }) {
  const [q, setQ] = useState('');
  const sel = new Set(selected);
  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return discounts;
    return discounts.filter((d) => `${d.code || ''} ${d.name || ''}`.toLowerCase().includes(needle));
  }, [discounts, q]);
  const toggle = (id) => {
    const next = new Set(sel);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onChange([...next]);
  };

  if (discounts.length === 0) {
    return (
      <p className="px-3 py-3 text-xs text-slate-400 text-center border border-dashed border-slate-200 rounded-lg">
        No other discount codes exist yet in this workspace.
      </p>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <Label className="text-xs">Exclude these codes ({selected.length} selected)</Label>
        {selected.length > 0 && (
          <button
            type="button"
            onClick={() => onChange([])}
            className="text-[11px] text-slate-500 hover:text-slate-900"
          >
            Clear
          </button>
        )}
      </div>
      <div className="relative mb-2">
        <I.search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search by code or name…"
          className="pl-8 h-9"
        />
      </div>
      <div className="max-h-56 overflow-y-auto rounded-lg border border-slate-200 bg-white divide-y divide-slate-100">
        {filtered.length === 0 ? (
          <p className="px-3 py-4 text-xs text-slate-400 text-center">No codes match.</p>
        ) : (
          filtered.map((d) => {
            const on = sel.has(d.id);
            return (
              <label
                key={d.id}
                className="flex items-center gap-3 px-3 py-2 text-sm hover:bg-slate-50 cursor-pointer"
              >
                <input type="checkbox" checked={on} onChange={() => toggle(d.id)} className="rounded" />
                <span className="font-mono text-xs font-semibold text-slate-900 w-28 truncate">{d.code}</span>
                <span className="flex-1 truncate text-slate-700">{d.name || '—'}</span>
              </label>
            );
          })
        )}
      </div>
    </div>
  );
}

// ─── Free-gift fields ──────────────────────────────────────────────
// Free-gift discount config. The discount has no `value`; instead it
// adds one of the chosen gift products to the cart at $0 when the cart
// subtotal hits `minimum_order`. The checkout picks the first in-stock
// gift; out-of-stock products are skipped (handled at checkout time).
function GiftFields({
  products,
  selected,
  onChangeSelected,
  quantity,
  onChangeQuantity,
  threshold,
  giftError,
}) {
  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3 text-xs text-slate-600">
        <span className="font-semibold text-slate-900">Free gift.</span> When the cart subtotal hits{' '}
        <span className="font-mono font-semibold text-slate-900">${Number(threshold || 0).toFixed(2)}</span>,
        the first in-stock gift is added at $0. Set the spend threshold below in the{' '}
        <span className="italic">Requirements</span> section.
      </div>

      <ProductPicker
        products={products}
        selected={selected}
        onChange={onChangeSelected}
        label="Gift products"
      />
      {giftError ? <p className="text-xs text-red-500">{giftError}</p> : null}

      <div className="max-w-[220px]">
        <Label className="mb-1.5 block text-xs">Gift quantity</Label>
        <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white overflow-hidden">
          <button
            type="button"
            onClick={() => onChangeQuantity(Math.max(1, (Number(quantity) || 1) - 1))}
            className="w-9 h-10 hover:bg-slate-50 text-slate-600 inline-flex items-center justify-center"
          >
            <I.minus size={13} />
          </button>
          <span className="w-12 text-center text-sm font-mono tabular-nums">{Number(quantity) || 1}</span>
          <button
            type="button"
            onClick={() => onChangeQuantity(Math.min(99, (Number(quantity) || 1) + 1))}
            className="w-9 h-10 hover:bg-slate-50 text-slate-600 inline-flex items-center justify-center"
          >
            <I.plus size={13} />
          </button>
        </div>
        <p className="text-[11px] text-slate-400 mt-1.5">
          How many of the gift to add per redemption (1–99).
        </p>
      </div>
    </div>
  );
}

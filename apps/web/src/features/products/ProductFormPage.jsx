import { useEffect, useMemo, useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ProductCreateSchema, ProductUpdateSchema } from '@elvera/shared';
import { toast } from 'sonner';
import { useAuth } from '@/lib/auth';
import { useCategories } from '@/lib/queries/category';
import { useGenerateProductCopy } from '@/lib/queries/ai';
import { cn } from '@/lib/cn';
import { fmt } from '@/lib/fmt';
import { CategoryManageModal } from './CategoryManageModal';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { NativeSelect } from '@/components/ui/native-select';
import { Modal } from '@/components/ui/modal';
import { I } from '@/components/ui/icon';
import { ProductSwatch } from './ProductSwatch';
import { ConfirmModal } from './ConfirmModal';
import { ProductImageGallery } from './ProductImageGallery';

const EMPTY = {
  name: '',
  description: '',
  sku: '',
  category_id: '',
  cost_price: '',
  price: '',
  sale_price: '',
  tax_rate: '',
  stock_quantity: '',
  low_stock_threshold: '',
  track_inventory: false,
  is_active: false,
  image_url: '',
  images: [],
};

function defaultsFrom(product) {
  if (!product) return EMPTY;
  return {
    name: product.name ?? '',
    description: product.description ?? '',
    sku: product.sku ?? '',
    category_id: product.category_id ?? '',
    cost_price: product.cost_price ?? '',
    price: product.price ?? '',
    sale_price: product.sale_price ?? '',
    tax_rate: product.tax_rate ?? '',
    stock_quantity: product.stock_quantity ?? '',
    low_stock_threshold: product.low_stock_threshold ?? '',
    track_inventory: !!product.track_inventory,
    is_active: !!product.is_active,
    image_url: product.image_url ?? '',
    images: Array.isArray(product.images) ? product.images : [],
  };
}

function clean(values) {
  const out = {};
  for (const [k, v] of Object.entries(values)) {
    if (v === '' || v === null || v === undefined) continue;
    out[k] = v;
  }
  return out;
}

export function ProductFormPage({ product, onCancel, onSave, onDelete, saving, deleting }) {
  const isEdit = !!product;
  const { currentWorkspace } = useAuth();
  const workspaceId = currentWorkspace?.id;
  const categoriesQ = useCategories(workspaceId);
  const categories = categoriesQ.data || [];
  const generateCopy = useGenerateProductCopy(workspaceId);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [showCatModal, setShowCatModal] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [aiOptions, setAiOptions] = useState([]);

  const {
    register,
    handleSubmit,
    control,
    watch,
    setValue,
    formState: { errors, isDirty },
  } = useForm({
    resolver: zodResolver(isEdit ? ProductUpdateSchema : ProductCreateSchema),
    defaultValues: defaultsFrom(product),
  });

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, []);

  // Watch for live preview + metrics
  const values = watch();
  const numCost = Number(values.cost_price) || 0;
  const numRetail = Number(values.price) || 0;
  const numSale = values.sale_price === '' || values.sale_price == null ? null : Number(values.sale_price);
  const numStock = Number(values.stock_quantity) || 0;
  const numReorder = Number(values.low_stock_threshold) || 0;
  const numTax = Number(values.tax_rate) || 10;

  const margin = numRetail > 0 ? Math.round(((numRetail - numCost) / numRetail) * 100) : 0;
  const markup = numCost > 0 ? Math.round(((numRetail - numCost) / numCost) * 100) : 0;
  const gst = numRetail * (numTax / (100 + numTax));
  const profit = numRetail - numCost;
  const stockStatus = useMemo(() => {
    if (!values.track_inventory) return 'untracked';
    if (numStock === 0) return 'out';
    if (numReorder > 0 && numStock <= numReorder) return 'low';
    return 'in';
  }, [values.track_inventory, numStock, numReorder]);

  // `clean()` drops empty strings, which is fine for create but breaks
  // "unset" on edit (the API never sees the field, so the old value sticks).
  // For nullable identifiers like `category_id`, convert empty → explicit null
  // when editing so the user can move a product back to "Uncategorised".
  const prepare = (vals) => {
    const out = clean(vals);
    if (isEdit && vals.category_id === '' && product?.category_id) {
      out.category_id = null;
    }
    return out;
  };

  const generateAiCopy = async () => {
    const name = (values.name || '').trim();
    if (!name) {
      toast.error('Add a product name first — the AI needs something to work from.');
      return;
    }
    setAiOpen(true);
    setAiOptions([]);
    try {
      const categoryName = categories.find((c) => c.id === values.category_id)?.name;
      const result = await generateCopy.mutateAsync({
        name,
        category: categoryName,
        sku: values.sku || undefined,
        current_description: values.description || undefined,
      });
      setAiOptions(result?.options || []);
    } catch (err) {
      setAiOpen(false);
      toast.error(err.message || 'Failed to generate descriptions');
    }
  };

  const submit = handleSubmit(async (vals) => {
    await onSave(prepare(vals));
  });

  // Save-as-draft = same save, but force is_active=false before submit
  const saveAsDraft = handleSubmit(async (vals) => {
    await onSave(prepare({ ...vals, is_active: false }));
  });
  // Save & publish = force is_active=true
  const savePublish = handleSubmit(async (vals) => {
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
                Products
              </button>
              <I.chevRight size={11} className="text-slate-300" />
              <span className="text-slate-900 font-medium truncate">
                {isEdit ? values.name || product.name : 'New product'}
              </span>
            </nav>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight mt-0.5">
              {isEdit ? values.name || product.name || 'Edit product' : 'Add new product'}
            </h1>
          </div>

          <div className="flex items-center gap-2 ml-auto">
            {isDirty && (
              <span className="text-[11px] text-amber-700 bg-amber-50 px-2 py-1 rounded-md font-medium flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500" /> Unsaved changes
              </span>
            )}
            {isEdit && (
              <Button
                size="md"
                variant="ghost"
                type="button"
                className="text-red-600 hover:bg-red-50"
                onClick={() => setConfirmDelete(true)}
                disabled={saving || deleting}
              >
                <I.trash size={14} /> Delete
              </Button>
            )}
            <Button size="md" variant="outline" type="button" onClick={goBack} disabled={saving}>
              Cancel
            </Button>
            <Button size="md" variant="outline" type="button" onClick={saveAsDraft} disabled={saving}>
              {saving ? 'Saving…' : 'Save as draft'}
            </Button>
            <Button size="md" variant="primary" type="button" onClick={savePublish} disabled={saving}>
              {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Save & publish'}
            </Button>
          </div>
        </div>
      </div>

      {/* Two-column body */}
      <form onSubmit={submit} className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-5 mt-5">
        {/* LEFT — form */}
        <div className="space-y-4 min-w-0">
          {/* Product info */}
          <Card className="p-5">
            <SectionHeader
              title="Product information"
              subtitle="Name and description. Appear on the storefront and POS."
            />
            <div className="space-y-4">
              <div>
                <Label className="mb-1.5 block">
                  Product name <span className="text-red-500">*</span>
                </Label>
                <Input placeholder="e.g. House Blend · 1kg" {...register('name')} />
                <FieldError msg={errors.name?.message} />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <Label>Description</Label>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={generateAiCopy}
                    disabled={!values.name?.trim() || generateCopy.isPending}
                    title={
                      !values.name?.trim()
                        ? 'Enter a product name to enable AI'
                        : 'Generate descriptions with AI'
                    }
                  >
                    {generateCopy.isPending ? (
                      <I.refresh size={12} className="animate-spin" />
                    ) : (
                      <I.sparkles size={12} />
                    )}{' '}
                    AI generate
                  </Button>
                </div>
                <Textarea
                  rows={3}
                  placeholder="Describe your product. A clear 2–3 sentence description helps search and conversion."
                  {...register('description')}
                />
                <FieldError msg={errors.description?.message} />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <Label className="mb-1.5 block">SKU</Label>
                  <Input placeholder="e.g. EB-HB-1K" className="font-mono" {...register('sku')} />
                  <FieldError msg={errors.sku?.message} />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <Label>Category</Label>
                    <button
                      type="button"
                      onClick={() => setShowCatModal(true)}
                      className="text-[11px] font-medium text-slate-600 hover:text-slate-900 inline-flex items-center gap-1"
                    >
                      <I.settings size={11} /> Manage
                    </button>
                  </div>
                  <Controller
                    control={control}
                    name="category_id"
                    render={({ field }) => (
                      <NativeSelect
                        value={field.value || ''}
                        onChange={(e) => {
                          const v = e.target.value;
                          if (v === '__manage__') {
                            setShowCatModal(true);
                          } else {
                            field.onChange(v);
                          }
                        }}
                      >
                        <option value="">Uncategorised</option>
                        {categories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                        <option value="__manage__">+ Add / edit categories…</option>
                      </NativeSelect>
                    )}
                  />
                  <FieldError msg={errors.category_id?.message} />
                </div>
                <div>
                  <Label className="mb-1.5 block">Tax rate (%)</Label>
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    max="100"
                    placeholder="10"
                    {...register('tax_rate')}
                  />
                  <FieldError msg={errors.tax_rate?.message} />
                </div>
              </div>
            </div>
          </Card>

          {/* Pricing & stock */}
          <Card className="p-5">
            <SectionHeader
              title="Pricing & stock"
              subtitle="Cost, retail and stock. Margins update live on the right."
            />
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <MoneyField
                  label="Cost price (AUD)"
                  name="cost_price"
                  register={register}
                  error={errors.cost_price?.message}
                  disabled={isEdit}
                  hint={isEdit ? 'Locked after creation — historical COGS is preserved.' : undefined}
                />
                <MoneyField
                  label="Retail price (AUD)"
                  required
                  name="price"
                  register={register}
                  error={errors.price?.message}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <MoneyField
                  label="Sale price (optional)"
                  name="sale_price"
                  register={register}
                  error={errors.sale_price?.message}
                />
                <div>
                  <Label className="mb-1.5 block">Stock quantity</Label>
                  <Input
                    type="number"
                    min="0"
                    className="font-mono"
                    placeholder="0"
                    {...register('stock_quantity')}
                  />
                  <FieldError msg={errors.stock_quantity?.message} />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Label className="mb-1.5 block">Reorder point</Label>
                  <Input
                    type="number"
                    min="0"
                    className="font-mono"
                    placeholder="Trigger a draft PO at this level"
                    {...register('low_stock_threshold')}
                  />
                  <p className="text-[11px] text-slate-400 mt-1.5">
                    When stock hits this level, Elvera flags it as low.
                  </p>
                  <FieldError msg={errors.low_stock_threshold?.message} />
                </div>
                <ControlRow
                  title="Track inventory"
                  desc="Decrement stock on each order. Required for low-stock alerts."
                  control={
                    <Controller
                      control={control}
                      name="track_inventory"
                      render={({ field }) => (
                        <Switch checked={!!field.value} onCheckedChange={field.onChange} />
                      )}
                    />
                  }
                />
              </div>
            </div>
          </Card>

          {/* Images */}
          <Card className="p-5">
            <SectionHeader
              title="Images"
              subtitle="The first image is the primary used across storefront, POS and the catalogue list."
            />
            <Controller
              control={control}
              name="image_url"
              render={({ field: imageUrlField }) => (
                <Controller
                  control={control}
                  name="images"
                  render={({ field: imagesField }) => (
                    <ProductImageGallery
                      primary={imageUrlField.value || null}
                      gallery={imagesField.value || []}
                      workspaceId={workspaceId}
                      onChange={({ primary, gallery }) => {
                        imageUrlField.onChange(primary || '');
                        imagesField.onChange(gallery);
                      }}
                    />
                  )}
                />
              )}
            />
            <FieldError msg={errors.image_url?.message} />
            <FieldError msg={errors.images?.message} />
          </Card>

          {/* Visibility */}
          <Card className="p-5">
            <SectionHeader title="Visibility" subtitle="Where this product appears for customers." />
            <div className="space-y-2.5">
              <ToggleRow
                title="Active"
                desc="Inactive products are hidden from the storefront and POS."
                control={
                  <Controller
                    control={control}
                    name="is_active"
                    render={({ field }) => (
                      <Switch checked={!!field.value} onCheckedChange={field.onChange} />
                    )}
                  />
                }
              />
            </div>
          </Card>
        </div>

        {/* RIGHT — sticky summary */}
        <aside className="space-y-4">
          <div className="lg:sticky lg:top-24 space-y-4">
            {/* Storefront preview */}
            <Card className="p-0 overflow-hidden">
              <div className="px-4 py-2.5 border-b border-slate-100 flex items-center justify-between bg-slate-50/60">
                <p className="text-[10px] font-mono uppercase tracking-wider text-slate-500">
                  Storefront preview
                </p>
                <Badge tone={values.is_active ? 'green' : 'slate'} size="sm">
                  {values.is_active ? 'Live' : 'Draft'}
                </Badge>
              </div>
              {values.name ? (
                <div className="p-3">
                  <div className="rounded-lg overflow-hidden">
                    <ProductSwatch product={values} size="lg" />
                  </div>
                  <p className="text-sm font-semibold text-slate-900 mt-2.5 truncate">{values.name}</p>
                  <p className="text-xs text-slate-500 line-clamp-2 mt-0.5 min-h-[28px]">
                    {values.description || 'Add a description…'}
                  </p>
                  <div className="flex items-baseline gap-2 mt-2">
                    <span className="text-base font-bold text-slate-900 tabular-nums">
                      ${(numSale ?? numRetail).toFixed(2)}
                    </span>
                    {numSale != null && numRetail > numSale && (
                      <span className="text-xs text-slate-400 line-through font-mono tabular-nums">
                        ${numRetail.toFixed(2)}
                      </span>
                    )}
                    {numSale != null && (
                      <Badge tone="orange" size="xs">
                        Sale
                      </Badge>
                    )}
                  </div>
                </div>
              ) : (
                <div className="p-6 text-center text-xs text-slate-400">
                  Enter a name to preview how this product will look.
                </div>
              )}
            </Card>

            {/* Live metrics */}
            <Card className="p-4">
              <p className="text-[10px] font-mono uppercase tracking-wider text-slate-500 mb-3">
                Live metrics
              </p>
              <div className="space-y-2.5">
                <MetricRow
                  label="Margin"
                  value={numCost > 0 ? `${margin}%` : '—'}
                  tone={margin >= 50 ? 'green' : margin >= 30 ? 'slate' : 'amber'}
                />
                <MetricRow label="Markup" value={numCost > 0 ? `${markup}%` : '—'} />
                <MetricRow label="GST" value={fmt.moneyFull(gst)} />
                <MetricRow label="Profit / unit" value={fmt.moneyFull(profit)} />
                <div className="pt-2 border-t border-slate-100 space-y-2.5">
                  <MetricRow label="Stock value (cost)" value={fmt.moneyFull(numStock * numCost)} />
                  <MetricRow label="Stock value (retail)" value={fmt.moneyFull(numStock * numRetail)} />
                </div>
              </div>
            </Card>

            {/* Stock status */}
            <Card className="p-4">
              <p className="text-[10px] font-mono uppercase tracking-wider text-slate-500 mb-2">
                Stock status
              </p>
              {stockStatus === 'untracked' && (
                <p className="text-xs text-slate-500">
                  Inventory tracking is off &mdash; this product won&rsquo;t trigger stock alerts.
                </p>
              )}
              {stockStatus === 'in' && (
                <Badge tone="green" size="md">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> In stock
                </Badge>
              )}
              {stockStatus === 'low' && (
                <Badge tone="amber" size="md">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500" /> Low stock
                </Badge>
              )}
              {stockStatus === 'out' && (
                <Badge tone="red" size="md">
                  <span className="w-1.5 h-1.5 rounded-full bg-red-500" /> Out of stock
                </Badge>
              )}
              {stockStatus !== 'in' && stockStatus !== 'untracked' && numReorder > 0 && (
                <p className="text-[11px] text-slate-500 mt-2">
                  Stock <span className="font-mono font-semibold text-slate-700">{numStock}</span> · reorder
                  at <span className="font-mono font-semibold text-slate-700">{numReorder}</span>
                </p>
              )}
            </Card>

            <div className="p-3 rounded-xl border border-slate-200/70 bg-slate-50/60">
              <div className="flex items-start gap-2">
                <I.sparkles size={13} className="text-slate-500 mt-0.5" />
                <div className="text-[11px] text-slate-600 leading-relaxed">
                  <p className="font-semibold text-slate-700 mb-0.5">Tip</p>
                  Products with a description and an image convert{' '}
                  <span className="font-semibold text-slate-700">3.2&times;</span> better on the storefront.
                </div>
              </div>
            </div>
          </div>
        </aside>
      </form>

      {/* Confirms */}
      <ConfirmModal
        open={confirmDelete}
        busy={deleting}
        onClose={() => setConfirmDelete(false)}
        onConfirm={async () => {
          await onDelete(product.id);
          setConfirmDelete(false);
        }}
        title="Delete this product?"
        description="This cannot be undone. Historical orders and invoices that reference this product will keep their data."
        confirmLabel="Delete"
        tone="red"
      />
      <ConfirmModal
        open={confirmCancel}
        onClose={() => setConfirmCancel(false)}
        onConfirm={() => {
          setConfirmCancel(false);
          onCancel();
        }}
        title="Discard changes?"
        description="You have unsaved changes. Going back will lose them."
        confirmLabel="Discard"
        tone="amber"
      />

      <CategoryManageModal
        open={showCatModal}
        onClose={() => setShowCatModal(false)}
        onPickAfterCreate={(created) => {
          if (created?.id) {
            setValue('category_id', created.id, { shouldDirty: true });
          }
        }}
      />

      <AiCopyModal
        open={aiOpen}
        loading={generateCopy.isPending}
        options={aiOptions}
        productName={values.name}
        onClose={() => setAiOpen(false)}
        onPick={(text) => {
          setValue('description', text, { shouldDirty: true });
          setAiOpen(false);
        }}
      />
    </div>
  );
}

// ── Helpers ──────────────────────────────────────────────────────────
function SectionHeader({ title, subtitle }) {
  return (
    <div className="mb-4">
      <p className="text-sm font-semibold text-slate-900">{title}</p>
      {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
    </div>
  );
}

function MoneyField({ label, name, register, error, required, disabled, hint }) {
  return (
    <div>
      <Label className="mb-1.5 block">
        {label}
        {required && <span className="text-red-500"> *</span>}
      </Label>
      <div className="relative">
        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-mono text-xs">$</span>
        <Input
          type="number"
          step="0.01"
          min="0"
          placeholder="0.00"
          className="font-mono pl-7"
          disabled={disabled}
          {...register(name)}
        />
      </div>
      {hint && !error && <p className="text-[11px] text-slate-400 mt-1">{hint}</p>}
      <FieldError msg={error} />
    </div>
  );
}

function ControlRow({ title, desc, control }) {
  return (
    <div className="flex items-start gap-3 p-3 rounded-lg border border-slate-200 bg-slate-50/40">
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-slate-900">{title}</p>
        <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">{desc}</p>
      </div>
      <div className="shrink-0">{control}</div>
    </div>
  );
}

function ToggleRow({ title, desc, control }) {
  return (
    <div className="flex items-start gap-3 p-3 rounded-lg border border-slate-200">
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-slate-900">{title}</p>
        <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">{desc}</p>
      </div>
      <div className="shrink-0">{control}</div>
    </div>
  );
}

function MetricRow({ label, value, tone = 'slate' }) {
  const tones = {
    slate: 'text-slate-900',
    green: 'text-emerald-700',
    amber: 'text-amber-700',
  };
  return (
    <div className="flex items-center justify-between">
      <span className="text-[11px] text-slate-500">{label}</span>
      <span className={cn('text-sm font-mono font-semibold tabular-nums', tones[tone])}>{value}</span>
    </div>
  );
}

function AiCopyModal({ open, loading, options, productName, onClose, onPick }) {
  const toneTone = { professional: 'blue', casual: 'green', enthusiastic: 'orange' };
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="AI-generated descriptions"
      description="Pick one — you can always edit it after."
      icon={<I.sparkles size={16} />}
      tone="blue"
      size="xl"
      footer={
        <Button size="sm" variant="outline" type="button" onClick={onClose}>
          Close
        </Button>
      }
    >
      {loading ? (
        <div className="flex flex-col items-center justify-center py-10">
          <I.refresh size={20} className="text-slate-400 animate-spin mb-3" />
          <p className="text-sm text-slate-500">
            Generating descriptions for{' '}
            <span className="font-medium text-slate-700">{productName || 'this product'}</span>…
          </p>
        </div>
      ) : options.length === 0 ? (
        <div className="py-10 text-center text-sm text-slate-500">No suggestions returned.</div>
      ) : (
        <div className="space-y-2">
          {options.map((opt) => (
            <button
              key={opt.tone}
              type="button"
              onClick={() => onPick(opt.text)}
              className="w-full text-left p-4 rounded-xl border border-slate-200 hover:border-slate-900 hover:bg-slate-50 transition-colors"
            >
              <div className="flex items-center justify-between mb-1.5">
                <Badge tone={toneTone[opt.tone] || 'slate'} size="sm">
                  {opt.tone}
                </Badge>
                <span className="text-[10px] text-slate-400 font-mono">
                  {opt.text.length} chars
                </span>
              </div>
              <p className="text-sm text-slate-700 leading-relaxed">{opt.text}</p>
            </button>
          ))}
        </div>
      )}
    </Modal>
  );
}

function FieldError({ msg }) {
  if (!msg) return null;
  return <p className="mt-1 text-xs text-red-500">{msg}</p>;
}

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
import { ProductImageCarousel } from './ProductImageCarousel';
import { ConfirmModal } from '@/components/ui/confirm-modal';
import { ProductImageGallery } from './ProductImageGallery';
import { TagInput, TagBadgeList } from './TagInput';
import { UnsavedChangesGuard } from '@/lib/UnsavedChangesGuard';
import { ChannelRow } from './Channels';
import { CHANNELS, channelCount } from './constants';

// Manually-added products default to non-tracked (per the design's warning
// dialog: "this is for non-tracked products"). Channels default to website +
// POS on; wholesale stays off until the user opts in.
const EMPTY = {
  name: '',
  description: '',
  sku: '',
  category_id: '',
  price: '',
  sale_price: '',
  tax_rate: '',
  stock_quantity: '',
  low_stock_threshold: '',
  track_inventory: false,
  visible_website: true,
  visible_pos: true,
  visible_wholesale: false,
  image_url: '',
  images: [],
  tags: [],
};

function defaultsFrom(product) {
  if (!product) return EMPTY;
  return {
    name: product.name ?? '',
    description: product.description ?? '',
    sku: product.sku ?? '',
    category_id: product.category_id ?? '',
    price: product.price ?? '',
    sale_price: product.sale_price ?? '',
    tax_rate: product.tax_rate ?? '',
    stock_quantity: product.stock_quantity ?? '',
    low_stock_threshold: product.low_stock_threshold ?? '',
    track_inventory: !!product.track_inventory,
    visible_website: product.visible_website ?? true,
    visible_pos: product.visible_pos ?? true,
    visible_wholesale: product.visible_wholesale ?? false,
    image_url: product.image_url ?? '',
    images: Array.isArray(product.images) ? product.images : [],
    tags: Array.isArray(product.tags) ? product.tags : [],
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

  // Watch for live preview + metrics. Cost / margin intentionally absent —
  // cost is tracked per-PO and surfaced from the Inventory page.
  const values = watch();
  const numRetail = Number(values.price) || 0;
  const numSale = values.sale_price === '' || values.sale_price == null ? null : Number(values.sale_price);
  const numStock = Number(values.stock_quantity) || 0;
  const numReorder = Number(values.low_stock_threshold) || 0;
  const numTax = Number(values.tax_rate) || 10;

  const gst = numRetail * (numTax / (100 + numTax));
  const liveChannels = channelCount({
    visible_website: values.visible_website,
    visible_pos: values.visible_pos,
    visible_wholesale: values.visible_wholesale,
  });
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
  //
  // Channel booleans are always included verbatim (clean drops only blanks,
  // not `false`). "Live" status is now derived from the three channel flags;
  // there's no separate is_active column anymore.
  const prepare = (vals) => {
    const out = clean(vals);
    if (isEdit && vals.category_id === '' && product?.category_id) {
      out.category_id = null;
    }
    out.visible_website = !!vals.visible_website;
    out.visible_pos = !!vals.visible_pos;
    out.visible_wholesale = !!vals.visible_wholesale;
    out.tags = Array.isArray(vals.tags) ? vals.tags : [];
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

  // Save as draft = unpublish everywhere (all three channels off). Save &
  // publish = at least Website + POS on (preserve whatever the user has set
  // for wholesale).
  const saveAsDraft = handleSubmit(async (vals) => {
    await onSave(
      prepare({
        ...vals,
        visible_website: false,
        visible_pos: false,
        visible_wholesale: false,
      }),
    );
  });
  const savePublish = handleSubmit(async (vals) => {
    const anyChannel = vals.visible_website || vals.visible_pos || vals.visible_wholesale;
    await onSave(
      prepare({
        ...vals,
        // If none are on yet, sensible default = website + POS.
        visible_website: anyChannel ? vals.visible_website : true,
        visible_pos: anyChannel ? vals.visible_pos : true,
      }),
    );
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

              {/* Tags — Shopify-style chip input. Drives storefront collection
                  pages (e.g. "Bestseller" → /collections/bestseller). */}
              <div>
                <Label className="mb-1.5 block">Tags</Label>
                <Controller
                  control={control}
                  name="tags"
                  render={({ field }) => <TagInput value={field.value || []} onChange={field.onChange} />}
                />
                <p className="text-[11px] text-slate-400 mt-1.5">
                  Tags drive storefront pages and collections — e.g. add{' '}
                  <span className="font-mono">Bestseller</span> to feature this on your homepage.
                </p>
                <FieldError msg={errors.tags?.message} />
              </div>
            </div>
          </Card>

          {/* Pricing & stock */}
          <Card className="p-5">
            <SectionHeader
              title="Pricing & stock"
              subtitle="Retail price and stock behaviour. Cost is tracked per-PO and shown on the right."
            />
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <MoneyField
                  label="Retail price (AUD)"
                  required
                  name="price"
                  register={register}
                  error={errors.price?.message}
                />
                <MoneyField
                  label="Sale price (optional)"
                  name="sale_price"
                  register={register}
                  error={errors.sale_price?.message}
                />
              </div>

              <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
                <I.info size={11} className="text-slate-400" />
                Cost price is set per-batch via Purchase Orders — Elvera maintains a weighted average
                automatically.
              </p>

              {/* Track inventory toggle — when ON, stock + reorder become read-only */}
              <ControlRow
                title="Track inventory"
                desc="Decrement stock on every sale and surface low-stock alerts. When on, stock is adjusted via Purchase Orders, Invoices and Stocktakes — not directly here."
                control={
                  <Controller
                    control={control}
                    name="track_inventory"
                    render={({ field }) => (
                      <Switch checked={!!field.value} onCheckedChange={field.onChange} />
                    )}
                  />
                }
                highlighted={!!values.track_inventory}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Label className="mb-1.5 block">
                    Stock quantity
                    {values.track_inventory && (
                      <span className="text-[10px] font-mono text-slate-400 ml-2 normal-case">read-only</span>
                    )}
                  </Label>
                  <div className="relative">
                    <Input
                      type="number"
                      min="0"
                      className={cn(
                        'font-mono',
                        values.track_inventory && 'bg-slate-50 text-slate-400 cursor-not-allowed pr-9',
                      )}
                      placeholder="0"
                      disabled={!!values.track_inventory}
                      {...register('stock_quantity')}
                    />
                    {values.track_inventory && (
                      <I.lock
                        size={11}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-300 pointer-events-none"
                      />
                    )}
                  </div>
                  {values.track_inventory && (
                    <p className="text-[11px] text-slate-500 mt-1.5 flex items-start gap-1">
                      <I.info size={11} className="text-slate-400 shrink-0 mt-0.5" />
                      Set via PO or Invoice — open the Inventory page to adjust.
                    </p>
                  )}
                  <FieldError msg={errors.stock_quantity?.message} />
                </div>
                <div>
                  <Label className="mb-1.5 block">Reorder point</Label>
                  <Input
                    type="number"
                    min="0"
                    className={cn(
                      'font-mono',
                      !values.track_inventory && 'bg-slate-50 text-slate-400 cursor-not-allowed',
                    )}
                    placeholder="Trigger a draft PO at this level"
                    disabled={!values.track_inventory}
                    {...register('low_stock_threshold')}
                  />
                  <p className="text-[11px] text-slate-400 mt-1.5">
                    When stock hits this level, Elvera flags it as low.
                  </p>
                  <FieldError msg={errors.low_stock_threshold?.message} />
                </div>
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

          {/* Visibility — per-channel. A product can be live on the website
              but hidden at POS, or wholesale-only. */}
          <Card className="p-5">
            <SectionHeader
              title="Visibility"
              subtitle="Toggle each channel independently. A product can be live on the website but hidden at POS, for example."
            />
            <div className="space-y-2.5">
              {CHANNELS.map((ch) => (
                <Controller
                  key={ch.id}
                  control={control}
                  name={ch.field}
                  render={({ field }) => (
                    <ChannelRow channel={ch} value={!!field.value} onChange={field.onChange} />
                  )}
                />
              ))}
            </div>
            {liveChannels === 0 && (
              <div className="mt-3 flex items-start gap-2 px-3 py-2 rounded-md bg-amber-50 border border-amber-100">
                <I.alertTri size={12} className="text-amber-600 mt-0.5 shrink-0" />
                <p className="text-[11px] text-amber-800 leading-relaxed">
                  Not visible anywhere. Customers can&apos;t find or buy this product until you enable at
                  least one channel.
                </p>
              </div>
            )}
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
                {liveChannels === 0 ? (
                  <Badge tone="slate" size="sm">
                    Hidden
                  </Badge>
                ) : liveChannels === 3 ? (
                  <Badge tone="green" size="sm">
                    All channels
                  </Badge>
                ) : (
                  <Badge tone="green" size="sm">
                    {liveChannels} channels
                  </Badge>
                )}
              </div>
              {values.name ? (
                <div className="p-3">
                  <ProductImageCarousel product={values} rounded="rounded-lg" />
                  <p className="text-sm font-semibold text-slate-900 mt-2.5 truncate">{values.name}</p>
                  <p className="text-xs text-slate-500 line-clamp-2 mt-0.5 min-h-[28px]">
                    {values.description || 'Add a description…'}
                  </p>
                  {Array.isArray(values.tags) && values.tags.length > 0 && (
                    <div className="mt-2">
                      <TagBadgeList tags={values.tags} max={3} />
                    </div>
                  )}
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

            {/* Channels at a glance */}
            <Card className="p-4">
              <p className="text-[10px] font-mono uppercase tracking-wider text-slate-500 mb-3">Channels</p>
              <div className="space-y-1.5">
                {CHANNELS.map((ch) => {
                  const on = !!values[ch.field];
                  const Ic = ch.icon;
                  return (
                    <div key={ch.id} className="flex items-center gap-2.5 text-sm">
                      {Ic ? <Ic size={12} className={cn(on ? 'text-slate-700' : 'text-slate-300')} /> : null}
                      <span className={cn('flex-1', on ? 'text-slate-700' : 'text-slate-400')}>
                        {ch.label}
                      </span>
                      <span
                        className={cn('text-[10px] font-mono', on ? 'text-emerald-600' : 'text-slate-400')}
                      >
                        {on ? '● Live' : '○ Hidden'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </Card>

            {/* Pricing readout — no cost/margin (cost lives in PO) */}
            <Card className="p-4">
              <p className="text-[10px] font-mono uppercase tracking-wider text-slate-500 mb-3">Pricing</p>
              <div className="space-y-2.5">
                <MetricRow label="Retail" value={fmt.moneyFull(numRetail)} />
                {numSale != null && (
                  <MetricRow label="Sale price" value={fmt.moneyFull(numSale)} tone="amber" />
                )}
                <MetricRow label={`GST ${numTax}%`} value={fmt.moneyFull(gst)} />
                {values.track_inventory && (
                  <div className="pt-2 border-t border-slate-100 space-y-2.5">
                    <MetricRow label="Stock on hand" value={`${numStock} units`} />
                    <MetricRow label="Stock value (retail)" value={fmt.moneyFull(numStock * numRetail)} />
                  </div>
                )}
              </div>
              <p className="text-[10px] text-slate-400 mt-3 leading-relaxed">
                Cost & margin are tracked per-PO. View on the Inventory page.
              </p>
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
      <UnsavedChangesGuard
        isDirty={isDirty && !saving}
        description="You have unsaved changes to this product. Leaving now will discard them."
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

function ControlRow({ title, desc, control, highlighted }) {
  return (
    <div
      className={cn(
        'flex items-start gap-3 p-3 rounded-lg border transition-colors',
        highlighted ? 'border-slate-300 bg-slate-50/60' : 'border-slate-200',
      )}
    >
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
                <span className="text-[10px] text-slate-400 font-mono">{opt.text.length} chars</span>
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

import { I } from '@/components/ui/icon';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/cn';

// ─── Generic helpers ───
function Field({ label, hint, children }) {
  return (
    <div className="mb-3.5 last:mb-0">
      <Label className="mb-1.5 block text-xs font-medium text-slate-700">{label}</Label>
      {children}
      {hint ? <p className="text-[11px] text-slate-400 mt-1">{hint}</p> : null}
    </div>
  );
}

function Section({ icon: Icon, title, children }) {
  return (
    <div className="px-4 py-3.5 border-b border-slate-100 last:border-b-0">
      <div className="flex items-center gap-1.5 mb-2.5">
        {Icon ? <Icon size={11} className="text-slate-400" /> : null}
        <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">{title}</p>
      </div>
      {children}
    </div>
  );
}

function SegmentedControl({ value, onChange, options }) {
  return (
    <div className="inline-flex p-0.5 rounded-lg border border-slate-200 bg-white w-full">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={cn(
            'flex-1 h-8 rounded-md text-xs font-medium inline-flex items-center justify-center gap-1',
            value === o.value ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900',
          )}
        >
          {o.icon ? <o.icon size={12} /> : null}
          {o.label}
        </button>
      ))}
    </div>
  );
}

function NumberStepper({ value, onChange, min = 1, max = 6 }) {
  const v = Number(value || min);
  return (
    <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white overflow-hidden">
      <button
        type="button"
        onClick={() => onChange(Math.max(min, v - 1))}
        className="w-8 h-8 hover:bg-slate-50 inline-flex items-center justify-center text-slate-600"
      >
        <I.minus size={12} />
      </button>
      <span className="w-10 text-center text-sm font-mono tabular-nums">{v}</span>
      <button
        type="button"
        onClick={() => onChange(Math.min(max, v + 1))}
        className="w-8 h-8 hover:bg-slate-50 inline-flex items-center justify-center text-slate-600"
      >
        <I.plus size={12} />
      </button>
    </div>
  );
}

function ColorInput({ value, onChange }) {
  return (
    <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white overflow-hidden h-10">
      <input
        type="color"
        value={value || '#000000'}
        onChange={(e) => onChange(e.target.value)}
        className="w-10 h-full border-0 bg-transparent cursor-pointer p-0"
        style={{ appearance: 'none' }}
      />
      <input
        type="text"
        value={value || ''}
        onChange={(e) => onChange(e.target.value)}
        placeholder="#000000"
        className="flex-1 px-2 text-sm font-mono outline-none bg-transparent"
      />
      {value ? (
        <button
          type="button"
          onClick={() => onChange('')}
          className="w-8 h-full text-slate-400 hover:text-slate-700"
          title="Clear"
        >
          <I.x size={12} />
        </button>
      ) : null}
    </div>
  );
}

// ─── Style panel (shared, all block types) ───
function StylePanel({ style, onUpdate }) {
  const s = style || {};
  const patch = (k, v) => onUpdate({ ...s, [k]: v });
  return (
    <Section icon={I.palette} title="Style">
      <div className="grid grid-cols-2 gap-3">
        <Field label="Background">
          <ColorInput value={s.bg_color} onChange={(v) => patch('bg_color', v)} />
        </Field>
        <Field label="Text">
          <ColorInput value={s.text_color} onChange={(v) => patch('text_color', v)} />
        </Field>
      </div>
      <Field label="Font family">
        <select
          value={s.font_family || ''}
          onChange={(e) => patch('font_family', e.target.value)}
          className="flex h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
        >
          <option value="">Default</option>
          <option value="Inter, system-ui, sans-serif">Inter</option>
          <option value="Roboto, system-ui, sans-serif">Roboto</option>
          <option value="'Playfair Display', Georgia, serif">Playfair Display</option>
          <option value="Georgia, 'Times New Roman', serif">Georgia</option>
          <option value="'JetBrains Mono', ui-monospace, monospace">JetBrains Mono</option>
        </select>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Font size" hint="e.g. 1rem, 18px">
          <Input
            value={s.font_size || ''}
            placeholder="default"
            onChange={(e) => patch('font_size', e.target.value)}
          />
        </Field>
        <Field label="Min height" hint="e.g. 480px">
          <Input
            value={s.height || ''}
            placeholder="auto"
            onChange={(e) => patch('height', e.target.value)}
          />
        </Field>
      </div>
      <Field label="Vertical padding" hint="e.g. 4rem, 80px">
        <Input
          value={s.padding_y || ''}
          placeholder="default"
          onChange={(e) => patch('padding_y', e.target.value)}
        />
      </Field>
      <Field label="Alignment">
        <SegmentedControl
          value={s.align || 'left'}
          onChange={(v) => patch('align', v)}
          options={[
            { value: 'left', label: 'Left', icon: I.alignLeft },
            { value: 'center', label: 'Center', icon: I.alignCenter },
            { value: 'right', label: 'Right', icon: I.alignRight },
          ]}
        />
      </Field>
    </Section>
  );
}

// ─── Per-type content panels ───
function HeroFields({ data, onUpdate }) {
  const patch = (k, v) => onUpdate({ ...data, [k]: v });
  return (
    <>
      <Field label="Headline">
        <Input value={data.heading || ''} onChange={(e) => patch('heading', e.target.value)} />
      </Field>
      <Field label="Subheading">
        <Textarea
          rows={2}
          value={data.subheading || ''}
          onChange={(e) => patch('subheading', e.target.value)}
        />
      </Field>
      <Field label="Background image (URL)">
        <Input
          value={data.image || ''}
          placeholder="https://…"
          onChange={(e) => patch('image', e.target.value)}
        />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="CTA label" hint="Leave blank to hide the button">
          <Input value={data.cta_label || ''} onChange={(e) => patch('cta_label', e.target.value)} />
        </Field>
        <Field label="CTA link">
          <Input
            value={data.cta_url || ''}
            placeholder="/products"
            onChange={(e) => patch('cta_url', e.target.value)}
          />
        </Field>
      </div>
      <Field label="Vertical alignment">
        <SegmentedControl
          value={data.vertical_align || 'middle'}
          onChange={(v) => patch('vertical_align', v)}
          options={[
            { value: 'top', label: 'Top' },
            { value: 'middle', label: 'Middle' },
            { value: 'bottom', label: 'Bottom' },
          ]}
        />
      </Field>
    </>
  );
}

function ProductsFields({ data, onUpdate, products }) {
  const patch = (k, v) => onUpdate({ ...data, [k]: v });
  const ids = Array.isArray(data.product_ids) ? data.product_ids : [];
  const toggleId = (id) =>
    patch('product_ids', ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]);
  return (
    <>
      <Field label="Heading">
        <Input value={data.heading || ''} onChange={(e) => patch('heading', e.target.value)} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Columns">
          <NumberStepper value={data.columns || 3} onChange={(v) => patch('columns', v)} min={1} max={6} />
        </Field>
        <Field label="Limit">
          <NumberStepper value={data.limit || 6} onChange={(v) => patch('limit', v)} min={1} max={24} />
        </Field>
      </div>
      <Field label="Sort by">
        <select
          value={data.sort_by || 'newest'}
          onChange={(e) => patch('sort_by', e.target.value)}
          className="flex h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
        >
          <option value="newest">Newest</option>
          <option value="price_asc">Price: low to high</option>
          <option value="price_desc">Price: high to low</option>
          <option value="manual">Manual (pick below)</option>
        </select>
      </Field>
      <Field label="Pick products" hint="Empty = use sort + limit">
        <div className="max-h-48 overflow-y-auto rounded-lg border border-slate-200 bg-white">
          {(products || []).length === 0 ? (
            <p className="px-3 py-2 text-xs text-slate-400">No products yet.</p>
          ) : (
            (products || []).map((p) => (
              <label
                key={p.id}
                className="flex items-center gap-2 px-3 py-1.5 text-sm hover:bg-slate-50 cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={ids.includes(p.id)}
                  onChange={() => toggleId(p.id)}
                  className="rounded"
                />
                <span className="flex-1 truncate">{p.name}</span>
                <span className="text-xs font-mono text-slate-500">${Number(p.price || 0).toFixed(2)}</span>
              </label>
            ))
          )}
        </div>
      </Field>
    </>
  );
}

function CategoriesFields({ data, onUpdate, categories }) {
  const patch = (k, v) => onUpdate({ ...data, [k]: v });
  const ids = Array.isArray(data.category_ids) ? data.category_ids : [];
  const toggleId = (id) =>
    patch('category_ids', ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]);
  return (
    <>
      <Field label="Heading">
        <Input value={data.heading || ''} onChange={(e) => patch('heading', e.target.value)} />
      </Field>
      <Field label="Columns">
        <NumberStepper value={data.columns || 3} onChange={(v) => patch('columns', v)} min={1} max={6} />
      </Field>
      <Field label="Pick categories" hint="Empty = first 6">
        <div className="max-h-48 overflow-y-auto rounded-lg border border-slate-200 bg-white">
          {(categories || []).length === 0 ? (
            <p className="px-3 py-2 text-xs text-slate-400">No categories yet.</p>
          ) : (
            (categories || []).map((c) => (
              <label
                key={c.id}
                className="flex items-center gap-2 px-3 py-1.5 text-sm hover:bg-slate-50 cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={ids.includes(c.id)}
                  onChange={() => toggleId(c.id)}
                  className="rounded"
                />
                <span className="flex-1 truncate">{c.name}</span>
              </label>
            ))
          )}
        </div>
      </Field>
    </>
  );
}

function TextFields({ data, onUpdate }) {
  const patch = (k, v) => onUpdate({ ...data, [k]: v });
  return (
    <>
      <Field label="Heading">
        <Input value={data.heading || ''} onChange={(e) => patch('heading', e.target.value)} />
      </Field>
      <Field label="Body">
        <Textarea rows={5} value={data.body || ''} onChange={(e) => patch('body', e.target.value)} />
      </Field>
    </>
  );
}

function ImageTextFields({ data, onUpdate }) {
  const patch = (k, v) => onUpdate({ ...data, [k]: v });
  return (
    <>
      <Field label="Heading">
        <Input value={data.heading || ''} onChange={(e) => patch('heading', e.target.value)} />
      </Field>
      <Field label="Body">
        <Textarea rows={4} value={data.body || ''} onChange={(e) => patch('body', e.target.value)} />
      </Field>
      <Field label="Image URL">
        <Input
          value={data.image || ''}
          placeholder="https://…"
          onChange={(e) => patch('image', e.target.value)}
        />
      </Field>
      <Field label="Image position">
        <SegmentedControl
          value={data.image_position || 'left'}
          onChange={(v) => patch('image_position', v)}
          options={[
            { value: 'left', label: 'Left' },
            { value: 'right', label: 'Right' },
          ]}
        />
      </Field>
    </>
  );
}

function FeaturesFields({ data, onUpdate }) {
  const patch = (k, v) => onUpdate({ ...data, [k]: v });
  const items = Array.isArray(data.items) ? data.items : [];
  const setItem = (i, next) => {
    const copy = [...items];
    copy[i] = { ...copy[i], ...next };
    patch('items', copy);
  };
  const remove = (i) =>
    patch(
      'items',
      items.filter((_, idx) => idx !== i),
    );
  const add = () => patch('items', [...items, { icon: 'check', title: 'New feature', body: '' }]);
  return (
    <>
      <Field label="Heading">
        <Input value={data.heading || ''} onChange={(e) => patch('heading', e.target.value)} />
      </Field>
      <div className="space-y-2">
        {items.map((it, i) => (
          <div key={i} className="p-2.5 border border-slate-200 rounded-md space-y-2 bg-slate-50/30">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-mono uppercase tracking-wider text-slate-400">Feature {i + 1}</p>
              <button onClick={() => remove(i)} className="text-slate-400 hover:text-rose-600">
                <I.trash size={12} />
              </button>
            </div>
            <Input
              value={it.icon || ''}
              placeholder="icon key (e.g. truck)"
              onChange={(e) => setItem(i, { icon: e.target.value })}
            />
            <Input
              value={it.title || ''}
              placeholder="Title"
              onChange={(e) => setItem(i, { title: e.target.value })}
            />
            <Textarea
              rows={2}
              value={it.body || ''}
              placeholder="Description"
              onChange={(e) => setItem(i, { body: e.target.value })}
            />
          </div>
        ))}
      </div>
      <Button variant="outline" size="sm" className="mt-2 w-full" onClick={add}>
        <I.plus size={12} /> Add feature
      </Button>
    </>
  );
}

function FeaturedProductFields({ data, onUpdate, products }) {
  const patch = (k, v) => onUpdate({ ...data, [k]: v });
  return (
    <>
      <Field label="Product">
        <select
          value={data.product_id || ''}
          onChange={(e) => patch('product_id', e.target.value)}
          className="flex h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
        >
          <option value="">— Pick one —</option>
          {(products || []).map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Layout">
        <SegmentedControl
          value={data.layout || 'split'}
          onChange={(v) => patch('layout', v)}
          options={[
            { value: 'split', label: 'Split' },
            { value: 'stacked', label: 'Stacked' },
          ]}
        />
      </Field>
    </>
  );
}

function FaqFields({ data, onUpdate }) {
  const patch = (k, v) => onUpdate({ ...data, [k]: v });
  const items = Array.isArray(data.items) ? data.items : [];
  const setItem = (i, next) => {
    const copy = [...items];
    copy[i] = { ...copy[i], ...next };
    patch('items', copy);
  };
  const remove = (i) =>
    patch(
      'items',
      items.filter((_, idx) => idx !== i),
    );
  const add = () => patch('items', [...items, { question: 'New question?', answer: '' }]);
  return (
    <>
      <Field label="Heading">
        <Input value={data.heading || ''} onChange={(e) => patch('heading', e.target.value)} />
      </Field>
      <div className="space-y-2">
        {items.map((it, i) => (
          <div key={i} className="p-2.5 border border-slate-200 rounded-md space-y-2 bg-slate-50/30">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-mono uppercase tracking-wider text-slate-400">Q {i + 1}</p>
              <button onClick={() => remove(i)} className="text-slate-400 hover:text-rose-600">
                <I.trash size={12} />
              </button>
            </div>
            <Input
              value={it.question || ''}
              placeholder="Question"
              onChange={(e) => setItem(i, { question: e.target.value })}
            />
            <Textarea
              rows={2}
              value={it.answer || ''}
              placeholder="Answer"
              onChange={(e) => setItem(i, { answer: e.target.value })}
            />
          </div>
        ))}
      </div>
      <Button variant="outline" size="sm" className="mt-2 w-full" onClick={add}>
        <I.plus size={12} /> Add question
      </Button>
    </>
  );
}

function HotspotImageFields({ data, onUpdate, products }) {
  const patch = (k, v) => onUpdate({ ...data, [k]: v });
  const hotspots = Array.isArray(data.hotspots) ? data.hotspots : [];
  const setHotspot = (i, next) => {
    const copy = [...hotspots];
    copy[i] = { ...copy[i], ...next };
    patch('hotspots', copy);
  };
  const remove = (i) =>
    patch(
      'hotspots',
      hotspots.filter((_, idx) => idx !== i),
    );
  const add = () => patch('hotspots', [...hotspots, { x: 50, y: 50, product_id: '' }]);
  return (
    <>
      <Field label="Image URL">
        <Input
          value={data.image || ''}
          placeholder="https://…"
          onChange={(e) => patch('image', e.target.value)}
        />
      </Field>
      <div className="space-y-2">
        {hotspots.map((h, i) => (
          <div key={i} className="p-2.5 border border-slate-200 rounded-md space-y-2 bg-slate-50/30">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-mono uppercase tracking-wider text-slate-400">Hotspot {i + 1}</p>
              <button onClick={() => remove(i)} className="text-slate-400 hover:text-rose-600">
                <I.trash size={12} />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Input
                type="number"
                min="0"
                max="100"
                value={h.x}
                onChange={(e) => setHotspot(i, { x: Number(e.target.value) })}
                placeholder="x %"
              />
              <Input
                type="number"
                min="0"
                max="100"
                value={h.y}
                onChange={(e) => setHotspot(i, { y: Number(e.target.value) })}
                placeholder="y %"
              />
            </div>
            <select
              value={h.product_id || ''}
              onChange={(e) => setHotspot(i, { product_id: e.target.value })}
              className="flex h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
            >
              <option value="">— Product —</option>
              {(products || []).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        ))}
      </div>
      <Button variant="outline" size="sm" className="mt-2 w-full" onClick={add}>
        <I.plus size={12} /> Add hotspot
      </Button>
    </>
  );
}

const FIELDS_BY_TYPE = {
  hero: HeroFields,
  products: ProductsFields,
  categories: CategoriesFields,
  text: TextFields,
  image_text: ImageTextFields,
  features: FeaturesFields,
  featured_product: FeaturedProductFields,
  faq: FaqFields,
  hotspot_image: HotspotImageFields,
};

// ─── Inspector entry point ───
export function BlockInspector({ block, onUpdate, onDelete, onDuplicate, products, categories }) {
  const Fields = FIELDS_BY_TYPE[block.type];
  const updateData = (data) => onUpdate({ ...block, data });
  const updateStyle = (style) => onUpdate({ ...block, style });
  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
      <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between bg-slate-50/40">
        <div className="min-w-0">
          <p className="text-[10px] font-mono uppercase tracking-wider text-slate-400">Block</p>
          <p className="text-sm font-bold text-slate-900 capitalize truncate">
            {block.type.replace('_', ' ')}
          </p>
        </div>
        <div className="flex items-center gap-1">
          {onDuplicate ? (
            <button
              onClick={onDuplicate}
              title="Duplicate"
              className="w-7 h-7 rounded-md hover:bg-slate-200/60 text-slate-500 hover:text-slate-900 inline-flex items-center justify-center"
            >
              <I.copy size={12} />
            </button>
          ) : null}
          {onDelete ? (
            <button
              onClick={onDelete}
              title="Delete"
              className="w-7 h-7 rounded-md hover:bg-rose-50 text-slate-400 hover:text-rose-600 inline-flex items-center justify-center"
            >
              <I.trash size={12} />
            </button>
          ) : null}
        </div>
      </div>
      <Section icon={I.edit} title="Content">
        {Fields ? (
          <Fields data={block.data || {}} onUpdate={updateData} products={products} categories={categories} />
        ) : (
          <p className="text-xs text-slate-400">No editor for this block type.</p>
        )}
      </Section>
      <StylePanel style={block.style} onUpdate={updateStyle} />
    </div>
  );
}

export { Field };

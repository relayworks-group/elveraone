import { I } from '@/components/ui/icon';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/cn';
import { SECTION_ALLOWED_BLOCKS, THEME_PRESETS, SOCIAL_PLATFORMS, blockDefaults } from '@elvera/shared';
import { sectionMeta } from './registry';
import {
  Field,
  PanelSection,
  Segmented,
  Stepper,
  Slider,
  ColorField,
  ImageField,
  SchemePicker,
} from './fields';

/**
 * Right-hand inspector for the section editor. Three modes, decided by
 * the editor's selection:
 *   - a section            → SectionInspector (content + blocks + design)
 *   - document chrome      → Announcement / Header / Footer inspectors
 *   - the theme            → ThemeInspector (tokens + presets)
 */

const FONT_OPTIONS = [
  'Newsreader',
  'Fraunces',
  'DM Serif Display',
  'Playfair Display',
  'Plus Jakarta Sans',
  'Inter',
  'Space Grotesk',
  'Archivo',
  'Syne',
  'JetBrains Mono',
];

// datetime-local inputs render blank for full ISO strings (with seconds /
// timezone) — normalise any stored value to the YYYY-MM-DDTHH:mm shape so
// re-editing a countdown doesn't silently clear its deadline.
function toDatetimeLocal(value) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function FontSelect({ value, onChange }) {
  return (
    <select
      value={value || ''}
      onChange={(e) => onChange(e.target.value)}
      className="flex h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm"
    >
      {FONT_OPTIONS.map((f) => (
        <option key={f} value={f}>
          {f}
        </option>
      ))}
    </select>
  );
}

// Shared section-header fields: eyebrow (small label) + heading + the
// left/centre alignment, used by every section that shows a SectionHead.
function HeadFields({ s, p, align = true }) {
  return (
    <>
      <Field label="Eyebrow" hint="Small label above the heading — leave blank to hide">
        <Input
          value={s.eyebrow || ''}
          placeholder="e.g. Featured"
          onChange={(e) => p({ eyebrow: e.target.value })}
        />
      </Field>
      <Field label="Heading">
        <Input value={s.heading || ''} onChange={(e) => p({ heading: e.target.value })} />
      </Field>
      {align ? (
        <Field label="Heading alignment">
          <Segmented
            value={s.align || 'center'}
            onChange={(v) => p({ align: v })}
            options={[
              { value: 'left', label: 'Left' },
              { value: 'center', label: 'Center' },
            ]}
          />
        </Field>
      ) : null}
    </>
  );
}

// ─── Per-type settings forms ────────────────────────────────────────
function SettingsFields({ section, patchSettings, products, categories, workspaceId }) {
  const s = section.settings || {};
  const p = patchSettings;
  switch (section.type) {
    case 'hero':
    case 'image_banner':
      return (
        <>
          <Field label="Background image">
            <ImageField value={s.image} onChange={(v) => p({ image: v })} workspaceId={workspaceId} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Overlay">
              <Slider value={s.overlay} onChange={(v) => p({ overlay: v })} min={0} max={85} unit="%" />
            </Field>
            <Field label="Min height">
              <Slider
                value={s.minH}
                onChange={(v) => p({ minH: v })}
                min={200}
                max={900}
                step={10}
                unit="px"
              />
            </Field>
          </div>
          <Field label="Align">
            <Segmented
              value={s.align || 'center'}
              onChange={(v) => p({ align: v })}
              options={[
                { value: 'left', label: 'Left' },
                { value: 'center', label: 'Center' },
                { value: 'right', label: 'Right' },
              ]}
            />
          </Field>
          <Field label="Vertical align" hint="Where the content sits within the section height">
            <Segmented
              value={s.verticalAlign || 'middle'}
              onChange={(v) => p({ verticalAlign: v })}
              options={[
                { value: 'top', label: 'Top' },
                { value: 'middle', label: 'Middle' },
                { value: 'bottom', label: 'Bottom' },
              ]}
            />
          </Field>
        </>
      );
    case 'slideshow':
      return (
        <>
          <Field label="Autoplay">
            <Switch checked={s.autoplay !== false} onCheckedChange={(v) => p({ autoplay: v })} />
          </Field>
          {s.autoplay !== false && (
            <Field label="Interval (seconds)">
              <Stepper value={s.interval || 5} onChange={(v) => p({ interval: v })} min={2} max={15} />
            </Field>
          )}
          <Field label="Min height">
            <Slider value={s.minH} onChange={(v) => p({ minH: v })} min={240} max={900} step={10} unit="px" />
          </Field>
        </>
      );
    case 'video':
      return (
        <>
          <Field label="Heading">
            <Input value={s.heading || ''} onChange={(e) => p({ heading: e.target.value })} />
          </Field>
          <Field label="Video URL" hint="YouTube or Vimeo link">
            <Input
              value={s.url || ''}
              placeholder="https://youtube.com/watch?v=…"
              onChange={(e) => p({ url: e.target.value })}
            />
          </Field>
          <Field label="Aspect ratio">
            <Segmented
              value={s.aspect || '16/9'}
              onChange={(v) => p({ aspect: v })}
              options={[
                { value: '16/9', label: '16:9' },
                { value: '4/3', label: '4:3' },
                { value: '21/9', label: '21:9' },
              ]}
            />
          </Field>
        </>
      );
    case 'gallery':
      return (
        <>
          <HeadFields s={s} p={p} />
          <Field label="Columns">
            <Stepper value={s.columns || 3} onChange={(v) => p({ columns: v })} min={2} max={5} />
          </Field>
        </>
      );
    case 'image_text':
      return (
        <>
          <Field label="Image">
            <ImageField value={s.image} onChange={(v) => p({ image: v })} workspaceId={workspaceId} />
          </Field>
          <Field label="Image side">
            <Segmented
              value={s.imageSide || 'left'}
              onChange={(v) => p({ imageSide: v })}
              options={[
                { value: 'left', label: 'Left' },
                { value: 'right', label: 'Right' },
              ]}
            />
          </Field>
        </>
      );
    case 'countdown':
      return (
        <>
          <Field label="Heading">
            <Input value={s.heading || ''} onChange={(e) => p({ heading: e.target.value })} />
          </Field>
          <Field label="Sub-label">
            <Input value={s.sublabel || ''} onChange={(e) => p({ sublabel: e.target.value })} />
          </Field>
          <Field label="Deadline" hint="Visitors only see the timer once a deadline is set">
            <Input
              type="datetime-local"
              value={toDatetimeLocal(s.deadline)}
              onChange={(e) => p({ deadline: e.target.value })}
            />
          </Field>
        </>
      );
    case 'marquee':
      return (
        <>
          <Field label="Text">
            <Input value={s.text || ''} onChange={(e) => p({ text: e.target.value })} />
          </Field>
          <Field label="Speed" hint="Seconds per loop — lower is faster">
            <Slider value={s.speed} onChange={(v) => p({ speed: v })} min={5} max={60} unit="s" />
          </Field>
        </>
      );
    case 'rich_text':
      return (
        <Field label="Align">
          <Segmented
            value={s.align || 'center'}
            onChange={(v) => p({ align: v })}
            options={[
              { value: 'left', label: 'Left' },
              { value: 'center', label: 'Center' },
            ]}
          />
        </Field>
      );
    case 'multicolumn':
      return (
        <>
          <HeadFields s={s} p={p} />
          <Field label="Columns">
            <Stepper value={s.columns || 3} onChange={(v) => p({ columns: v })} min={2} max={4} />
          </Field>
        </>
      );
    case 'collection_list':
      return (
        <>
          <HeadFields s={s} p={p} />
          <Field label="Layout">
            <Segmented
              value={s.layout || 'bento'}
              onChange={(v) => p({ layout: v })}
              options={[
                { value: 'bento', label: 'Bento' },
                { value: 'uniform', label: 'Uniform' },
              ]}
            />
          </Field>
          <Field label="Columns">
            <Stepper value={s.columns || 3} onChange={(v) => p({ columns: v })} min={2} max={4} />
          </Field>
          <Field label="Categories" hint="Empty = first 6. Set images in Products → Manage categories.">
            <CheckList
              items={categories || []}
              checked={s.category_ids || []}
              onToggle={(id) =>
                p({
                  category_ids: (s.category_ids || []).includes(id)
                    ? (s.category_ids || []).filter((x) => x !== id)
                    : [...(s.category_ids || []), id],
                })
              }
              renderLabel={(c) => c.name}
            />
          </Field>
        </>
      );
    case 'product_grid':
      return (
        <>
          <HeadFields s={s} p={p} />
          <Field label="Source">
            <Segmented
              value={s.source || 'all'}
              onChange={(v) => p({ source: v })}
              options={[
                { value: 'all', label: 'All' },
                { value: 'category', label: 'Category' },
                { value: 'manual', label: 'Pick' },
              ]}
            />
          </Field>
          {s.source === 'category' && (
            <Field label="Category">
              <select
                value={s.category_id || ''}
                onChange={(e) => p({ category_id: e.target.value })}
                className="flex h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm"
              >
                <option value="">— Pick a category —</option>
                {(categories || []).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>
          )}
          {s.source === 'manual' && (
            <Field label="Products">
              <CheckList
                items={(products || []).filter((x) => x.visible_website !== false)}
                checked={s.product_ids || []}
                onToggle={(id) =>
                  p({
                    product_ids: (s.product_ids || []).includes(id)
                      ? (s.product_ids || []).filter((x) => x !== id)
                      : [...(s.product_ids || []), id],
                  })
                }
                renderLabel={(x) => x.name}
                renderMeta={(x) => `$${Number(x.price || 0).toFixed(2)}`}
                thumb={(x) => x.image_url}
              />
            </Field>
          )}
          <div className="grid grid-cols-2 gap-3">
            <Field label="Columns">
              <Stepper value={s.columns || 4} onChange={(v) => p({ columns: v })} min={2} max={6} />
            </Field>
            <Field label="Count">
              <Stepper value={s.count || 8} onChange={(v) => p({ count: v })} min={1} max={24} />
            </Field>
          </div>
          {s.source !== 'manual' && (
            <Field label="Sort">
              <select
                value={s.sort || 'newest'}
                onChange={(e) => p({ sort: e.target.value })}
                className="flex h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm"
              >
                <option value="newest">Newest</option>
                <option value="price_asc">Price: low to high</option>
                <option value="price_desc">Price: high to low</option>
              </select>
            </Field>
          )}
        </>
      );
    case 'featured_product':
      return (
        <>
          <Field label="Product">
            <select
              value={s.product_id || ''}
              onChange={(e) => p({ product_id: e.target.value })}
              className="flex h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm"
            >
              <option value="">— Pick one —</option>
              {(products || []).map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Layout">
            <Segmented
              value={s.layout || 'split'}
              onChange={(v) => p({ layout: v })}
              options={[
                { value: 'split', label: 'Split' },
                { value: 'stacked', label: 'Stacked' },
              ]}
            />
          </Field>
        </>
      );
    case 'hotspot_image':
      return (
        <>
          <Field label="Image">
            <ImageField value={s.image} onChange={(v) => p({ image: v })} workspaceId={workspaceId} />
          </Field>
          <div className="space-y-2">
            {(s.hotspots || []).map((h, i) => (
              <div key={i} className="p-2.5 border border-slate-200 rounded-md space-y-2 bg-slate-50/30">
                <div className="flex items-center justify-between">
                  <p className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                    Hotspot {i + 1}
                  </p>
                  <button
                    onClick={() => p({ hotspots: s.hotspots.filter((_, j) => j !== i) })}
                    className="text-slate-400 hover:text-rose-600"
                  >
                    <I.trash size={12} />
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    type="number"
                    min="0"
                    max="100"
                    value={h.x}
                    onChange={(e) =>
                      p({
                        hotspots: s.hotspots.map((x, j) =>
                          j === i ? { ...x, x: Number(e.target.value) } : x,
                        ),
                      })
                    }
                  />
                  <Input
                    type="number"
                    min="0"
                    max="100"
                    value={h.y}
                    onChange={(e) =>
                      p({
                        hotspots: s.hotspots.map((x, j) =>
                          j === i ? { ...x, y: Number(e.target.value) } : x,
                        ),
                      })
                    }
                  />
                </div>
                <select
                  value={h.product_id || ''}
                  onChange={(e) =>
                    p({
                      hotspots: s.hotspots.map((x, j) =>
                        j === i ? { ...x, product_id: e.target.value } : x,
                      ),
                    })
                  }
                  className="flex h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm"
                >
                  <option value="">— Product —</option>
                  {(products || []).map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name}
                    </option>
                  ))}
                </select>
              </div>
            ))}
            <Button
              variant="outline"
              size="sm"
              className="w-full"
              onClick={() => p({ hotspots: [...(s.hotspots || []), { x: 50, y: 50, product_id: '' }] })}
            >
              <I.plus size={12} /> Add hotspot
            </Button>
          </div>
        </>
      );
    case 'testimonials':
    case 'faq':
      return <HeadFields s={s} p={p} />;
    case 'logo_list':
      return (
        <Field label="Heading">
          <Input value={s.heading || ''} onChange={(e) => p({ heading: e.target.value })} />
        </Field>
      );
    case 'newsletter':
      return (
        <>
          <HeadFields s={s} p={p} align={false} />
          <Field label="Text">
            <Textarea rows={2} value={s.text || ''} onChange={(e) => p({ text: e.target.value })} />
          </Field>
          <Field label="Button label">
            <Input value={s.cta || ''} onChange={(e) => p({ cta: e.target.value })} />
          </Field>
          <p className="text-[11px] text-slate-400 leading-relaxed">
            Subscribers appear in <span className="font-medium">Customers</span> tagged{' '}
            <span className="font-mono">newsletter</span>.
          </p>
        </>
      );
    case 'contact_form':
      return (
        <>
          <Field label="Heading">
            <Input value={s.heading || ''} onChange={(e) => p({ heading: e.target.value })} />
          </Field>
          <p className="text-[11px] text-slate-400 leading-relaxed">
            Messages are logged on the customer&rsquo;s timeline in{' '}
            <span className="font-medium">Customers</span>. Edit the fields below.
          </p>
        </>
      );
    default:
      return null;
  }
}

function CheckList({ items, checked, onToggle, renderLabel, renderMeta, thumb }) {
  return (
    <div className="max-h-44 overflow-y-auto rounded-lg border border-slate-200 bg-white">
      {items.length === 0 ? (
        <p className="px-3 py-2 text-xs text-slate-400">Nothing here yet.</p>
      ) : (
        items.map((it) => (
          <label
            key={it.id}
            className="flex items-center gap-2 px-3 py-1.5 text-sm hover:bg-slate-50 cursor-pointer"
          >
            <input
              type="checkbox"
              checked={checked.includes(it.id)}
              onChange={() => onToggle(it.id)}
              className="rounded"
            />
            {thumb && thumb(it) ? (
              <img src={thumb(it)} alt="" className="w-6 h-6 rounded object-cover" />
            ) : null}
            <span className="flex-1 truncate">{renderLabel(it)}</span>
            {renderMeta ? <span className="text-xs font-mono text-slate-500">{renderMeta(it)}</span> : null}
          </label>
        ))
      )}
    </div>
  );
}

// ─── Inner block fields ─────────────────────────────────────────────
function BlockFields({ block, onChange, workspaceId }) {
  const patch = (k, v) => onChange({ ...block, [k]: v });
  switch (block.type) {
    case 'heading':
      return (
        <>
          <Field label="Text">
            <Textarea rows={2} value={block.text || ''} onChange={(e) => patch('text', e.target.value)} />
          </Field>
          <Field label="Size">
            <Segmented
              value={block.size || 'xl'}
              onChange={(v) => patch('size', v)}
              options={[
                { value: 'sm', label: 'S' },
                { value: 'md', label: 'M' },
                { value: 'xl', label: 'XL' },
              ]}
            />
          </Field>
        </>
      );
    case 'text':
      return (
        <Field label="Text">
          <Textarea rows={4} value={block.text || ''} onChange={(e) => patch('text', e.target.value)} />
        </Field>
      );
    case 'button':
      return (
        <>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Label">
              <Input value={block.text || ''} onChange={(e) => patch('text', e.target.value)} />
            </Field>
            <Field label="Link">
              <Input
                value={block.href || ''}
                placeholder="/category/…"
                onChange={(e) => patch('href', e.target.value)}
              />
            </Field>
          </div>
          <Field label="Style">
            <Segmented
              value={block.style || 'primary'}
              onChange={(v) => patch('style', v)}
              options={[
                { value: 'primary', label: 'Primary' },
                { value: 'ghost', label: 'Ghost' },
              ]}
            />
          </Field>
        </>
      );
    case 'icon_item':
      return (
        <>
          <Field label="Icon key" hint="e.g. truck, refresh, shield, check">
            <Input value={block.ic || ''} onChange={(e) => patch('ic', e.target.value)} />
          </Field>
          <Field label="Title">
            <Input value={block.text || ''} onChange={(e) => patch('text', e.target.value)} />
          </Field>
          <Field label="Text">
            <Textarea rows={2} value={block.sub || ''} onChange={(e) => patch('sub', e.target.value)} />
          </Field>
        </>
      );
    case 'quote':
      return (
        <>
          <Field label="Quote">
            <Textarea rows={3} value={block.text || ''} onChange={(e) => patch('text', e.target.value)} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Name">
              <Input value={block.name || ''} onChange={(e) => patch('name', e.target.value)} />
            </Field>
            <Field label="Role">
              <Input value={block.role || ''} onChange={(e) => patch('role', e.target.value)} />
            </Field>
          </div>
        </>
      );
    case 'logo':
      return (
        <>
          <Field label="Text fallback">
            <Input value={block.text || ''} onChange={(e) => patch('text', e.target.value)} />
          </Field>
          <Field label="Logo image">
            <ImageField
              value={block.image || ''}
              onChange={(v) => patch('image', v)}
              workspaceId={workspaceId}
            />
          </Field>
        </>
      );
    case 'faq_item':
      return (
        <>
          <Field label="Question">
            <Input value={block.q || ''} onChange={(e) => patch('q', e.target.value)} />
          </Field>
          <Field label="Answer">
            <Textarea rows={3} value={block.a || ''} onChange={(e) => patch('a', e.target.value)} />
          </Field>
        </>
      );
    case 'image':
      return (
        <Field label="Image">
          <ImageField value={block.url || ''} onChange={(v) => patch('url', v)} workspaceId={workspaceId} />
        </Field>
      );
    case 'slide':
      return (
        <>
          <Field label="Heading">
            <Input value={block.heading || ''} onChange={(e) => patch('heading', e.target.value)} />
          </Field>
          <Field label="Text">
            <Input value={block.text || ''} onChange={(e) => patch('text', e.target.value)} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="CTA label">
              <Input value={block.cta || ''} onChange={(e) => patch('cta', e.target.value)} />
            </Field>
            <Field label="CTA link">
              <Input value={block.href || ''} onChange={(e) => patch('href', e.target.value)} />
            </Field>
          </div>
          <Field label="Background image">
            <ImageField
              value={block.image || ''}
              onChange={(v) => patch('image', v)}
              workspaceId={workspaceId}
            />
          </Field>
        </>
      );
    case 'field_text':
    case 'field_area':
      return (
        <>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Label">
              <Input value={block.label || ''} onChange={(e) => patch('label', e.target.value)} />
            </Field>
            <Field label="Placeholder">
              <Input value={block.ph || ''} onChange={(e) => patch('ph', e.target.value)} />
            </Field>
          </div>
          <Field label="Required">
            <Switch checked={!!block.required} onCheckedChange={(v) => patch('required', v)} />
          </Field>
        </>
      );
    case 'field_select':
      return (
        <>
          <Field label="Label">
            <Input value={block.label || ''} onChange={(e) => patch('label', e.target.value)} />
          </Field>
          <Field label="Options" hint="One per line">
            <Textarea
              rows={3}
              value={block.options || ''}
              onChange={(e) => patch('options', e.target.value)}
            />
          </Field>
        </>
      );
    default:
      return <p className="text-xs text-slate-400">No editor for this block.</p>;
  }
}

const BLOCK_LABELS = {
  heading: 'Heading',
  text: 'Text',
  button: 'Button',
  icon_item: 'Icon item',
  quote: 'Quote',
  logo: 'Logo',
  faq_item: 'Q&A',
  image: 'Image',
  slide: 'Slide',
  field_text: 'Text field',
  field_select: 'Dropdown',
  field_area: 'Text area',
};

function BlocksEditor({ section, onUpdate, selectedBlockId, onSelectBlock, workspaceId }) {
  const allowed = SECTION_ALLOWED_BLOCKS[section.type] || [];
  if (allowed.length === 0) return null;
  const blocks = section.blocks || [];
  const setBlocks = (next) => onUpdate({ ...section, blocks: next });
  const move = (i, dir) => {
    const j = i + dir;
    if (j < 0 || j >= blocks.length) return;
    const next = [...blocks];
    [next[i], next[j]] = [next[j], next[i]];
    setBlocks(next);
  };
  return (
    <PanelSection icon={I.layers} title="Blocks">
      <div className="space-y-1.5">
        {blocks.map((b, i) => {
          const open = selectedBlockId === b.id;
          return (
            <div
              key={b.id}
              className={cn(
                'rounded-lg border',
                open ? 'border-slate-300 bg-slate-50/40' : 'border-slate-200',
              )}
            >
              <div className="flex items-center gap-1 px-2 py-1.5">
                <button
                  type="button"
                  onClick={() => onSelectBlock(open ? null : b.id)}
                  className="flex-1 text-left text-xs font-medium text-slate-800 truncate"
                >
                  {BLOCK_LABELS[b.type] || b.type}
                  <span className="text-slate-400 font-normal ml-1.5 truncate">
                    {b.text || b.heading || b.q || b.label || ''}
                  </span>
                </button>
                <IconBtn disabled={i === 0} onClick={() => move(i, -1)}>
                  <I.chevUp size={11} />
                </IconBtn>
                <IconBtn disabled={i === blocks.length - 1} onClick={() => move(i, 1)}>
                  <I.chevDown size={11} />
                </IconBtn>
                <IconBtn onClick={() => setBlocks(blocks.filter((x) => x.id !== b.id))}>
                  <I.trash size={11} />
                </IconBtn>
              </div>
              {open && (
                <div className="px-3 pb-3 pt-1 border-t border-slate-100">
                  <BlockFields
                    block={b}
                    onChange={(next) => setBlocks(blocks.map((x) => (x.id === b.id ? next : x)))}
                    workspaceId={workspaceId}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>
      <div className="flex flex-wrap gap-1.5 mt-2.5">
        {allowed.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => {
              const nb = blockDefaults(t);
              setBlocks([...blocks, nb]);
              onSelectBlock(nb.id);
            }}
            className="px-2 h-7 rounded-md border border-dashed border-slate-300 text-[11px] text-slate-600 hover:border-slate-900 hover:text-slate-900 inline-flex items-center gap-1"
          >
            <I.plus size={10} /> {BLOCK_LABELS[t] || t}
          </button>
        ))}
      </div>
    </PanelSection>
  );
}

function IconBtn({ onClick, disabled, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="w-6 h-6 rounded inline-flex items-center justify-center text-slate-400 hover:text-slate-900 hover:bg-slate-100 disabled:opacity-30"
    >
      {children}
    </button>
  );
}

// ─── Section inspector ──────────────────────────────────────────────
export function SectionInspector({
  section,
  theme,
  onUpdate,
  onDelete,
  onDuplicate,
  products,
  categories,
  workspaceId,
  selectedBlockId,
  onSelectBlock,
}) {
  const meta = sectionMeta(section.type);
  const patchSettings = (delta) =>
    onUpdate({ ...section, settings: { ...(section.settings || {}), ...delta } });
  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
      <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between bg-slate-50/40">
        <div className="min-w-0">
          <p className="text-[10px] font-mono uppercase tracking-wider text-slate-400">{meta.group}</p>
          <p className="text-sm font-bold text-slate-900 truncate">{meta.label}</p>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => onUpdate({ ...section, hidden: !section.hidden })}
            title={section.hidden ? 'Show section' : 'Hide section'}
            className="w-7 h-7 rounded-md hover:bg-slate-200/60 text-slate-500 hover:text-slate-900 inline-flex items-center justify-center"
          >
            {section.hidden ? <I.eyeOff size={12} /> : <I.eye size={12} />}
          </button>
          <button
            onClick={onDuplicate}
            title="Duplicate"
            className="w-7 h-7 rounded-md hover:bg-slate-200/60 text-slate-500 hover:text-slate-900 inline-flex items-center justify-center"
          >
            <I.copy size={12} />
          </button>
          <button
            onClick={onDelete}
            title="Delete"
            className="w-7 h-7 rounded-md hover:bg-rose-50 text-slate-400 hover:text-rose-600 inline-flex items-center justify-center"
          >
            <I.trash size={12} />
          </button>
        </div>
      </div>

      <PanelSection icon={I.edit} title="Content">
        <SettingsFields
          section={section}
          patchSettings={patchSettings}
          products={products}
          categories={categories}
          workspaceId={workspaceId}
        />
      </PanelSection>

      <BlocksEditor
        section={section}
        onUpdate={onUpdate}
        selectedBlockId={selectedBlockId}
        onSelectBlock={onSelectBlock}
        workspaceId={workspaceId}
      />

      <PanelSection icon={I.palette} title="Design">
        <Field label="Colour scheme">
          <SchemePicker
            theme={theme}
            value={section.scheme || 's1'}
            onChange={(v) => onUpdate({ ...section, scheme: v })}
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Top padding">
            <Slider
              value={section.padTop}
              onChange={(v) => onUpdate({ ...section, padTop: v })}
              min={0}
              max={160}
              step={4}
              unit="px"
            />
          </Field>
          <Field label="Bottom padding">
            <Slider
              value={section.padBottom}
              onChange={(v) => onUpdate({ ...section, padBottom: v })}
              min={0}
              max={160}
              step={4}
              unit="px"
            />
          </Field>
        </div>
      </PanelSection>
    </div>
  );
}

// ─── Theme inspector ────────────────────────────────────────────────
export function ThemeInspector({ theme, onChange }) {
  const patch = (delta) => onChange({ ...theme, ...delta });
  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
      <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/40">
        <p className="text-[10px] font-mono uppercase tracking-wider text-slate-400">Store-wide</p>
        <p className="text-sm font-bold text-slate-900">Theme</p>
      </div>

      <PanelSection icon={I.sparkle} title="Presets">
        <div className="grid grid-cols-3 gap-1.5">
          {THEME_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onChange(structuredClone(p.theme))}
              title={p.desc}
              className="h-14 rounded-lg border border-slate-200 hover:border-slate-900 overflow-hidden text-left transition-colors"
              style={{ background: p.theme.schemes[0].bg }}
            >
              <span
                className="block px-2 pt-1.5 text-[10px] font-semibold"
                style={{ color: p.theme.schemes[0].text }}
              >
                {p.name}
              </span>
              <span className="flex gap-1 px-2 pt-1">
                {p.theme.schemes.map((s) => (
                  <span
                    key={s.id}
                    className="w-3 h-3 rounded-full border border-black/10"
                    style={{ background: s.bg === p.theme.schemes[0].bg && s.id !== 's1' ? s.btnBg : s.bg }}
                  />
                ))}
              </span>
            </button>
          ))}
        </div>
      </PanelSection>

      <PanelSection icon={I.type} title="Typography">
        <div className="grid grid-cols-1 gap-3">
          <Field label="Heading font">
            <FontSelect value={theme.headingFont} onChange={(v) => patch({ headingFont: v })} />
          </Field>
          <Field label="Body font">
            <FontSelect value={theme.bodyFont} onChange={(v) => patch({ bodyFont: v })} />
          </Field>
        </div>
      </PanelSection>

      <PanelSection icon={I.palette} title="Colour schemes">
        <div className="space-y-3">
          {theme.schemes.map((s, i) => (
            <div key={s.id} className="rounded-lg border border-slate-200 p-2.5">
              <p className="text-[10px] font-mono uppercase tracking-wider text-slate-400 mb-2">
                {s.id} · {s.name || 'Scheme'}
              </p>
              <div className="grid grid-cols-2 gap-2">
                {[
                  ['bg', 'Background'],
                  ['text', 'Text'],
                  ['muted', 'Muted'],
                  ['btnBg', 'Button'],
                  ['btnText', 'Button text'],
                ].map(([key, label]) => (
                  <div key={key}>
                    <p className="text-[10px] text-slate-500 mb-1">{label}</p>
                    <ColorField
                      value={s[key]}
                      onChange={(v) =>
                        patch({ schemes: theme.schemes.map((x, j) => (j === i ? { ...x, [key]: v } : x)) })
                      }
                    />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </PanelSection>

      <PanelSection icon={I.layout} title="Shape & spacing">
        <Field label="Button style">
          <Segmented
            value={theme.button.style}
            onChange={(v) => patch({ button: { ...theme.button, style: v } })}
            options={[
              { value: 'solid', label: 'Solid' },
              { value: 'outline', label: 'Outline' },
            ]}
          />
        </Field>
        <Field label="Button corner radius">
          <Slider
            value={theme.button.radius}
            onChange={(v) => patch({ button: { ...theme.button, radius: v } })}
            min={0}
            max={24}
            unit="px"
          />
        </Field>
        <Field label="Card / image radius">
          <Slider value={theme.radius} onChange={(v) => patch({ radius: v })} min={0} max={28} unit="px" />
        </Field>
        <Field label="Section spacing">
          <Slider
            value={theme.space}
            onChange={(v) => patch({ space: v })}
            min={0.75}
            max={1.5}
            step={0.05}
            unit="×"
          />
        </Field>
        <Field label="Shadow">
          <Segmented
            value={theme.shadow}
            onChange={(v) => patch({ shadow: v })}
            options={[
              { value: 'none', label: 'None' },
              { value: 'sm', label: 'S' },
              { value: 'md', label: 'M' },
              { value: 'lg', label: 'L' },
            ]}
          />
        </Field>
        <Field label="Content width">
          <Slider
            value={theme.container}
            onChange={(v) => patch({ container: v })}
            min={960}
            max={1440}
            step={20}
            unit="px"
          />
        </Field>
      </PanelSection>
    </div>
  );
}

// ─── Chrome inspectors ──────────────────────────────────────────────
export function AnnouncementInspector({ announcement, theme, onChange }) {
  const a = announcement || { enabled: false, messages: [], href: '', scheme: 's3' };
  const patch = (delta) => onChange({ ...a, ...delta });
  return (
    <ChromeShell title="Announcement bar">
      <Field label="Show announcement bar">
        <Switch checked={!!a.enabled} onCheckedChange={(v) => patch({ enabled: v })} />
      </Field>
      <Field label="Messages" hint="One per line — they rotate every few seconds">
        <Textarea
          rows={3}
          value={(a.messages || []).join('\n')}
          onChange={(e) =>
            patch({
              messages: e.target.value
                .split('\n')
                .map((s) => s.trim())
                .filter(Boolean)
                .slice(0, 5),
            })
          }
        />
      </Field>
      <Field label="Link" hint="Optional — where a click goes">
        <Input
          value={a.href || ''}
          placeholder="/category/sale"
          onChange={(e) => patch({ href: e.target.value })}
        />
      </Field>
      <Field label="Colour scheme">
        <SchemePicker theme={theme} value={a.scheme || 's3'} onChange={(v) => patch({ scheme: v })} />
      </Field>
    </ChromeShell>
  );
}

export function HeaderInspector({ header, onChange }) {
  const h = header || { sticky: true, showSearch: true, showCart: true, menu: [] };
  const patch = (delta) => onChange({ ...h, ...delta });
  return (
    <ChromeShell title="Header">
      <Field label="Menu position" hint="Where the menu sits between logo and icons">
        <Segmented
          value={h.menuAlign || 'right'}
          onChange={(v) => patch({ menuAlign: v })}
          options={[
            { value: 'left', label: 'Left' },
            { value: 'center', label: 'Center' },
            { value: 'right', label: 'Right' },
          ]}
        />
      </Field>
      <Field label="Sticky on scroll">
        <Switch checked={h.sticky !== false} onCheckedChange={(v) => patch({ sticky: v })} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Search icon">
          <Switch checked={h.showSearch !== false} onCheckedChange={(v) => patch({ showSearch: v })} />
        </Field>
        <Field label="Cart icon">
          <Switch checked={h.showCart !== false} onCheckedChange={(v) => patch({ showCart: v })} />
        </Field>
        <Field label="Sign-in link">
          <Switch checked={h.showAccount !== false} onCheckedChange={(v) => patch({ showAccount: v })} />
        </Field>
      </div>
      <LinkListEditor
        label="Menu"
        hint="Falls back to Settings → Navigation when empty"
        links={h.menu || []}
        onChange={(menu) => patch({ menu })}
        max={12}
      />
    </ChromeShell>
  );
}

export function FooterInspector({ footer, theme, onChange }) {
  const f = footer || { layout: 'columns', tagline: '', columns: [], socials: [], showPayments: true };
  const patch = (delta) => onChange({ ...f, ...delta });
  return (
    <ChromeShell title="Footer">
      <Field label="Layout">
        <Segmented
          value={f.layout || 'columns'}
          onChange={(v) => patch({ layout: v })}
          options={[
            { value: 'columns', label: 'Columns' },
            { value: 'minimal', label: 'Minimal' },
          ]}
        />
      </Field>
      {theme ? (
        <Field label="Colour scheme">
          <SchemePicker theme={theme} value={f.scheme || 's2'} onChange={(v) => patch({ scheme: v })} />
        </Field>
      ) : null}
      <Field label="Tagline">
        <Input value={f.tagline || ''} onChange={(e) => patch({ tagline: e.target.value })} />
      </Field>
      {f.layout !== 'minimal' && (
        <div className="space-y-3">
          {(f.columns || []).map((col, i) => (
            <div key={i} className="rounded-lg border border-slate-200 p-2.5 space-y-2">
              <div className="flex items-center gap-2">
                <Input
                  value={col.title || ''}
                  placeholder="Column title"
                  onChange={(e) =>
                    patch({
                      columns: f.columns.map((c, j) => (j === i ? { ...c, title: e.target.value } : c)),
                    })
                  }
                  className="h-8 text-xs"
                />
                <IconBtn onClick={() => patch({ columns: f.columns.filter((_, j) => j !== i) })}>
                  <I.trash size={11} />
                </IconBtn>
              </div>
              <LinkListEditor
                links={col.links || []}
                onChange={(links) =>
                  patch({ columns: f.columns.map((c, j) => (j === i ? { ...c, links } : c)) })
                }
                max={10}
              />
            </div>
          ))}
          {(f.columns || []).length < 3 && (
            <Button
              variant="outline"
              size="sm"
              className="w-full"
              onClick={() => patch({ columns: [...(f.columns || []), { title: 'Links', links: [] }] })}
            >
              <I.plus size={12} /> Add column
            </Button>
          )}
        </div>
      )}

      <Field label="Social profiles" hint="Shown as icons under your brand details">
        <div className="space-y-1.5">
          {(f.socials || []).map((s, i) => (
            <div key={i} className="flex items-center gap-1.5">
              <select
                value={s.platform}
                onChange={(e) =>
                  patch({
                    socials: f.socials.map((x, j) => (j === i ? { ...x, platform: e.target.value } : x)),
                  })
                }
                className="h-8 w-28 rounded-lg border border-slate-200 bg-white px-2 text-xs capitalize"
              >
                {SOCIAL_PLATFORMS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
              <Input
                value={s.url || ''}
                placeholder="https://…"
                onChange={(e) =>
                  patch({ socials: f.socials.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)) })
                }
                className="h-8 text-xs font-mono"
              />
              <IconBtn onClick={() => patch({ socials: f.socials.filter((_, j) => j !== i) })}>
                <I.trash size={11} />
              </IconBtn>
            </div>
          ))}
          {(f.socials || []).length < 6 && (
            <button
              type="button"
              onClick={() =>
                patch({
                  socials: [...(f.socials || []), { platform: 'instagram', url: 'https://instagram.com/' }],
                })
              }
              className="w-full h-8 rounded-md border border-dashed border-slate-300 text-[11px] text-slate-600 hover:border-slate-900 hover:text-slate-900 inline-flex items-center justify-center gap-1"
            >
              <I.plus size={10} /> Add social profile
            </button>
          )}
        </div>
      </Field>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Contact details" hint="From Storefront → Settings">
          <Switch checked={f.showContact !== false} onCheckedChange={(v) => patch({ showContact: v })} />
        </Field>
        <Field label="Newsletter box">
          <Switch
            checked={f.showNewsletter !== false}
            onCheckedChange={(v) => patch({ showNewsletter: v })}
          />
        </Field>
        <Field label="Payment badges">
          <Switch checked={f.showPayments !== false} onCheckedChange={(v) => patch({ showPayments: v })} />
        </Field>
        <Field label="Back-to-top button">
          <Switch checked={f.showBackToTop !== false} onCheckedChange={(v) => patch({ showBackToTop: v })} />
        </Field>
      </div>
    </ChromeShell>
  );
}

function LinkListEditor({ label, hint, links, onChange, max = 10 }) {
  return (
    <Field label={label} hint={hint}>
      <div className="space-y-1.5">
        {links.map((l, i) => (
          <div key={i} className="flex items-center gap-1.5">
            <Input
              value={l.label || ''}
              placeholder="Label"
              onChange={(e) => onChange(links.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))}
              className="h-8 text-xs"
            />
            <Input
              value={l.href || ''}
              placeholder="/path"
              onChange={(e) => onChange(links.map((x, j) => (j === i ? { ...x, href: e.target.value } : x)))}
              className="h-8 text-xs font-mono"
            />
            <IconBtn onClick={() => onChange(links.filter((_, j) => j !== i))}>
              <I.trash size={11} />
            </IconBtn>
          </div>
        ))}
        {links.length < max && (
          <button
            type="button"
            onClick={() => onChange([...links, { label: '', href: '/' }])}
            className="w-full h-8 rounded-md border border-dashed border-slate-300 text-[11px] text-slate-600 hover:border-slate-900 hover:text-slate-900 inline-flex items-center justify-center gap-1"
          >
            <I.plus size={10} /> Add link
          </button>
        )}
      </div>
    </Field>
  );
}

function ChromeShell({ title, children }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
      <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/40">
        <p className="text-[10px] font-mono uppercase tracking-wider text-slate-400">Store-wide</p>
        <p className="text-sm font-bold text-slate-900">{title}</p>
      </div>
      <div className="px-4 py-3.5">{children}</div>
    </div>
  );
}

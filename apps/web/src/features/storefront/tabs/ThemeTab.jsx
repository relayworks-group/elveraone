import { useMemo, useState } from 'react';
import { I } from '@/components/ui/icon';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { cn } from '@/lib/cn';
import { useAuth } from '@/lib/auth';
import { useStorePages, flattenPages } from '@/lib/queries/storefront';
import { useProducts, flattenProducts } from '@/lib/queries/product';
import { useCategories } from '@/lib/queries/category';
import { BlockRenderer } from '../blocks/BlockRenderer';

const THEMES = [
  {
    id: 'editorial',
    name: 'Editorial',
    desc: 'Type-led, generous whitespace. Best for story-driven brands.',
    preview: 'editorial',
    values: {
      global_font: 'Playfair Display',
      global_heading_color: '#1a1a1a',
      global_body_color: '#444444',
    },
  },
  {
    id: 'commerce',
    name: 'Commerce',
    desc: 'Dense product grid, conversion-focused.',
    preview: 'commerce',
    values: {
      global_font: 'Inter',
      global_heading_color: '#0f172a',
      global_body_color: '#334155',
    },
  },
  {
    id: 'mono',
    name: 'Mono',
    desc: 'Minimal monochrome. Perfect for premium positioning.',
    preview: 'mono',
    values: {
      global_font: 'Inter',
      global_heading_color: '#0f172a',
      global_body_color: '#475569',
    },
  },
  {
    id: 'natural',
    name: 'Natural',
    desc: 'Warm tones and serif accents. Made for craft and food brands.',
    preview: 'natural',
    values: {
      global_font: 'Georgia',
      global_heading_color: '#3a2e1f',
      global_body_color: '#5c4a37',
    },
  },
];

function detectCurrent(settings) {
  if (!settings) return null;
  const match = THEMES.find(
    (t) =>
      t.values.global_font === settings.global_font &&
      t.values.global_heading_color === settings.global_heading_color &&
      t.values.global_body_color === settings.global_body_color,
  );
  return match?.id || null;
}

export function ThemeTab({ settings, onApply, saving }) {
  const currentId = detectCurrent(settings);
  const [previewing, setPreviewing] = useState(null);

  return (
    <>
      <div className="flex items-start gap-3 p-4 rounded-lg bg-slate-900 text-white">
        <I.sparkle size={14} className="shrink-0 mt-0.5" />
        <div>
          <p className="text-sm font-semibold">Theme changes preview before going live</p>
          <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">
            Hit Preview to see your real content with the candidate theme. Apply when you're happy — visitors
            keep seeing the current theme until then.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {THEMES.map((t) => {
          const isCurrent = currentId === t.id;
          return (
            <Card
              key={t.id}
              className={cn(
                'overflow-hidden transition-all',
                isCurrent ? 'ring-2 ring-slate-900' : 'hover:border-slate-300',
              )}
            >
              <ThemePreview kind={t.preview} />
              <div className="p-4 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-semibold text-slate-900">{t.name}</p>
                    {isCurrent && (
                      <Badge tone="green" size="xs">
                        Current
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">{t.desc}</p>
                </div>
                <div className="flex flex-col gap-1.5 shrink-0">
                  <Button
                    size="sm"
                    variant={isCurrent ? 'outline' : 'default'}
                    disabled={saving}
                    onClick={() => onApply(t.values)}
                  >
                    {isCurrent ? 'Re-apply' : 'Apply'}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setPreviewing(t)}>
                    Preview
                  </Button>
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      <PreviewModal
        theme={previewing}
        settings={settings}
        onClose={() => setPreviewing(null)}
        onApply={() => {
          if (previewing) {
            onApply(previewing.values);
            setPreviewing(null);
          }
        }}
        saving={saving}
      />
    </>
  );
}

function ThemePreview({ kind }) {
  const styles = {
    editorial: {
      bg: 'linear-gradient(135deg, #f4eee2 0%, #e8dec9 100%)',
      primary: '#1a1a1a',
      text: 'Editorial · serif headers',
      italic: true,
    },
    commerce: {
      bg: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
      primary: '#fff',
      text: 'Commerce · grid-first',
      italic: false,
    },
    mono: { bg: '#fafafa', primary: '#0f172a', text: 'Mono · minimal', italic: false },
    natural: {
      bg: 'linear-gradient(135deg, #c98a4b 0%, #6b3a1a 100%)',
      primary: '#fff',
      text: 'Natural · craft',
      italic: true,
    },
  };
  const s = styles[kind] || styles.editorial;
  return (
    <div
      className="aspect-[16/9] relative overflow-hidden border-b border-slate-100"
      style={{ background: s.bg }}
    >
      <div className="absolute inset-0 stripe-bg opacity-20" />
      <div className="absolute inset-0 flex items-center justify-center p-6">
        <p
          className={cn('text-center font-bold tracking-tight', s.italic && 'italic font-mono')}
          style={{ color: s.primary, fontSize: 14, letterSpacing: '-0.02em' }}
        >
          {s.text}
        </p>
      </div>
    </div>
  );
}

// Live preview — renders the actual home page through BlockRenderer with
// the candidate theme overrides applied to settings. Falls back to a tiny
// sample page if the workspace doesn't have a home yet.
function PreviewModal({ theme, settings, onClose, onApply, saving }) {
  const { currentWorkspace } = useAuth();
  const workspaceId = currentWorkspace?.id;

  const pagesQ = useStorePages(workspaceId);
  const productsQ = useProducts(workspaceId, { is_active: true, limit: 24 });
  const categoriesQ = useCategories(workspaceId);

  const candidateSettings = useMemo(() => {
    if (!theme) return settings;
    return {
      ...settings,
      global_font: theme.values.global_font,
      global_heading_color: theme.values.global_heading_color,
      global_body_color: theme.values.global_body_color,
    };
  }, [theme, settings]);

  const home = useMemo(() => {
    const pages = flattenPages(pagesQ);
    return pages.find((p) => p.page_type === 'home' && p.slug === '');
  }, [pagesQ]);

  const previewBlocks = home?.blocks?.length ? home.blocks : SAMPLE_BLOCKS;

  if (!theme) return null;

  return (
    <Modal
      open
      onClose={onClose}
      title={`Preview: ${theme.name}`}
      description={
        home
          ? `Showing your real home page · ${home.blocks?.length || 0} blocks`
          : 'Sample content — your home page is empty'
      }
      size="xl"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
          <Button onClick={onApply} disabled={saving}>
            Apply theme
          </Button>
        </>
      }
    >
      <div
        className="-mx-6 max-h-[60vh] overflow-y-auto bg-slate-50 border-y border-slate-100"
        style={{
          fontFamily: fontStackFor(theme.values.global_font),
          color: theme.values.global_body_color,
        }}
      >
        <div className="bg-white mx-auto" style={{ maxWidth: 920 }}>
          <BlockRenderer
            blocks={previewBlocks}
            navigation
            footer
            settings={candidateSettings}
            products={flattenProducts(productsQ)}
            categories={categoriesQ.data || []}
          />
        </div>
      </div>
    </Modal>
  );
}

function fontStackFor(name) {
  if (!name) return undefined;
  if (/serif/i.test(name) || /Playfair|Georgia/.test(name)) return `'${name}', Georgia, serif`;
  if (/Mono/.test(name)) return `'${name}', ui-monospace, monospace`;
  return `'${name}', system-ui, sans-serif`;
}

const SAMPLE_BLOCKS = [
  {
    id: 'sample-hero',
    type: 'hero',
    data: {
      heading: 'A bold headline goes here',
      subheading: 'One line about what you sell and why visitors should care.',
      cta_label: 'Shop the collection',
      cta_url: '/products',
      alignment: 'center',
    },
    style: null,
  },
  {
    id: 'sample-features',
    type: 'features',
    data: {
      heading: 'Why us',
      items: [
        { icon: 'truck', title: 'Free shipping over $50', body: 'Australia-wide.' },
        { icon: 'refresh', title: 'Easy returns', body: '30 days, no questions.' },
        { icon: 'shield', title: 'Secure checkout', body: 'Stripe-powered.' },
      ],
    },
    style: null,
  },
  {
    id: 'sample-text',
    type: 'text',
    data: {
      heading: 'Built with care',
      body: 'A short paragraph about your brand. The look you see here is the theme — switch themes from the Theme tab.',
      alignment: 'center',
    },
    style: null,
  },
];

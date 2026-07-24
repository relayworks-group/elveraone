import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { I } from '@/components/ui/icon';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Modal } from '@/components/ui/modal';
import { NativeSelect as Select } from '@/components/ui/native-select';
import { cn } from '@/lib/cn';
import { useCreateStorePage } from '@/lib/queries/storefront';

const PAGE_STATUS = {
  published: { tone: 'green', dot: 'bg-emerald-500', label: 'Published' },
  draft: { tone: 'slate', dot: 'bg-slate-400', label: 'Draft' },
};

const TYPE_ICONS = {
  home: 'home',
  category: 'tag',
  product: 'pkg',
  cart: 'cart',
  checkout: 'card',
  custom: 'file',
};

const TYPE_LABELS = {
  home: 'Home',
  category: 'Category',
  product: 'Product',
  cart: 'Cart',
  checkout: 'Checkout',
  custom: 'Custom',
};

export function PagesTab({ workspaceId, pages, loading, onEdit }) {
  const [q, setQ] = useState('');
  const [type, setType] = useState('all');
  const [createOpen, setCreateOpen] = useState(false);

  const filtered = useMemo(() => {
    const lower = q.trim().toLowerCase();
    return pages.filter((p) => {
      if (type !== 'all' && p.page_type !== type) return false;
      if (!lower) return true;
      return (p.title || '').toLowerCase().includes(lower) || (p.slug || '').toLowerCase().includes(lower);
    });
  }, [pages, q, type]);

  return (
    <>
      <Card className="p-3">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative flex-1 min-w-[240px]">
            <I.search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search pages…"
              className="pl-9 h-9"
            />
          </div>
          <Select value={type} onChange={(e) => setType(e.target.value)} className="w-40 [&_select]:h-9">
            <option value="all">All types</option>
            <option value="home">Home</option>
            <option value="category">Category</option>
            <option value="product">Product</option>
            <option value="cart">Cart</option>
            <option value="checkout">Checkout</option>
            <option value="custom">Custom</option>
          </Select>
          <Button size="md" onClick={() => setCreateOpen(true)}>
            <I.plus size={13} /> New page
          </Button>
        </div>
      </Card>

      {loading ? (
        <Card className="p-10 text-center text-sm text-slate-400">Loading pages…</Card>
      ) : (
        <PagesTable rows={filtered} onEdit={onEdit} onCreate={() => setCreateOpen(true)} />
      )}

      <CreatePageModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        workspaceId={workspaceId}
        pages={pages}
        onCreated={(id) => {
          setCreateOpen(false);
          onEdit(id);
        }}
      />
    </>
  );
}

function PagesTable({ rows, onEdit, onCreate }) {
  if (rows.length === 0) {
    return (
      <Card className="p-12 text-center">
        <I.file size={28} className="mx-auto text-slate-300 mb-3" />
        <p className="text-sm font-medium text-slate-700">No pages match</p>
        <p className="text-xs text-slate-500 mt-1 mb-4">Start with the homepage or build a custom page.</p>
        <Button variant="outline" size="sm" onClick={onCreate}>
          <I.plus size={12} /> New page
        </Button>
      </Card>
    );
  }

  return (
    <Card className="overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50/60 border-b border-slate-200">
            <tr className="text-left">
              <th className="px-4 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Page
              </th>
              <th className="px-3 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Type
              </th>
              <th className="px-3 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500 text-right">
                Blocks
              </th>
              <th className="px-3 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Last edit
              </th>
              <th className="px-3 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Status
              </th>
              <th className="w-32 px-3 py-2.5"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((p) => {
              const s = p.is_published ? PAGE_STATUS.published : PAGE_STATUS.draft;
              const Ic = I[TYPE_ICONS[p.page_type] || 'file'] || I.file;
              return (
                <tr
                  key={p.id}
                  onClick={() => onEdit(p.id)}
                  className="hover:bg-slate-50/60 cursor-pointer transition-colors"
                >
                  <td className="px-4 py-3 align-middle">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-md bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                        <Ic size={14} />
                      </div>
                      <div className="min-w-0">
                        <p className="font-medium text-slate-900 text-sm truncate">
                          {p.title || `(${TYPE_LABELS[p.page_type]})`}
                        </p>
                        <p className="font-mono text-[10px] text-slate-500 truncate">{pathOf(p)}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-3 align-middle">
                    <Badge tone="slate" size="sm">
                      {TYPE_LABELS[p.page_type]}
                    </Badge>
                  </td>
                  <td className="px-3 py-3 align-middle text-right">
                    <span className="font-mono text-sm text-slate-700 tabular-nums">
                      {p.blocks?.length || 0}
                    </span>
                  </td>
                  <td className="px-3 py-3 align-middle">
                    <span className="text-xs text-slate-500">{formatTimeAgo(p.updated_at)}</span>
                  </td>
                  <td className="px-3 py-3 align-middle">
                    <Badge tone={s.tone} size="sm">
                      <span className={cn('w-1.5 h-1.5 rounded-full', s.dot)} /> {s.label}
                    </Badge>
                  </td>
                  <td className="px-3 py-3 align-middle text-right">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={(e) => {
                        e.stopPropagation();
                        onEdit(p.id);
                      }}
                    >
                      <I.edit size={11} /> Edit
                    </Button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function pathOf(p) {
  if (p.page_type === 'home') return '/';
  if (p.page_type === 'cart') return '/cart';
  if (p.page_type === 'checkout') return '/checkout';
  if (p.page_type === 'custom') return `/${p.slug}`;
  if (p.page_type === 'category') return p.slug ? `/category/${p.slug}` : '/category';
  if (p.page_type === 'product') return p.slug ? `/product/${p.slug}` : '/product';
  return '/';
}

function formatTimeAgo(iso) {
  if (!iso) return '—';
  const date = new Date(iso);
  const diffMs = Date.now() - date.getTime();
  const day = 86_400_000;
  if (diffMs < 60_000) return 'just now';
  if (diffMs < 3_600_000) return `${Math.floor(diffMs / 60_000)}m ago`;
  if (diffMs < day) return `${Math.floor(diffMs / 3_600_000)}h ago`;
  if (diffMs < 7 * day) return `${Math.floor(diffMs / day)}d ago`;
  return date.toLocaleDateString('en-AU', { day: 'numeric', month: 'short' });
}

export function CreatePageModal({ open, onClose, workspaceId, pages = [], onCreated }) {
  const [pageType, setPageType] = useState('custom');
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const create = useCreateStorePage(workspaceId);

  const needsSlug = pageType === 'custom' || pageType === 'category';
  // Singletons (home/cart/checkout + the default product page) can only
  // exist once — hide types that already do so the API can't 409.
  const hasSingleton = (type) => pages.some((p) => p.page_type === type && p.slug === '');

  const submit = async () => {
    if (!title.trim()) {
      toast.error('Title is required');
      return;
    }
    if (needsSlug && !slug.trim()) {
      toast.error('Slug is required');
      return;
    }
    try {
      // Seed with a sensible starter layout so the page isn't blank when the
      // user lands in the editor.
      const { defaultBlocksFor } = await import('../lib/page-templates');
      const res = await create.mutateAsync({
        page_type: pageType,
        slug: needsSlug ? slug : undefined,
        title,
        blocks: defaultBlocksFor(pageType),
        is_published: false,
      });
      onCreated(res?.data?.id);
      setTitle('');
      setSlug('');
      setPageType('custom');
    } catch (err) {
      toast.error(err.message || 'Failed to create page');
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="New page"
      description="Pick a type and a name. You'll edit blocks next."
      icon={<I.file size={16} />}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={create.isPending}>
            Create & edit
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <div>
          <Label className="mb-1.5 block text-xs">Type</Label>
          <Select value={pageType} onChange={(e) => setPageType(e.target.value)}>
            <option value="custom">Custom page</option>
            {!hasSingleton('home') && <option value="home">Home (default)</option>}
            <option value="category">Category override</option>
            {!hasSingleton('product') && <option value="product">Product (default)</option>}
            {!hasSingleton('cart') && <option value="cart">Cart</option>}
            {!hasSingleton('checkout') && <option value="checkout">Checkout</option>}
          </Select>
        </div>
        <div>
          <Label className="mb-1.5 block text-xs">Title</Label>
          <Input
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (!slug) setSlug(slugify(e.target.value));
            }}
            placeholder="About us"
          />
        </div>
        {needsSlug && (
          <div>
            <Label className="mb-1.5 block text-xs">URL slug</Label>
            <div className="relative">
              <Input
                value={slug}
                onChange={(e) => setSlug(slugify(e.target.value))}
                placeholder="about"
                className="pl-8 font-mono"
              />
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-mono text-sm">
                /
              </span>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}

function slugify(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

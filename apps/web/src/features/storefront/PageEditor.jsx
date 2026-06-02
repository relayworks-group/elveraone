import { useEffect, useMemo, useState } from 'react';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import { toast } from 'sonner';
import { I } from '@/components/ui/icon';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Modal } from '@/components/ui/modal';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/cn';
import { useAuth } from '@/lib/auth';
import { useProducts, flattenProducts } from '@/lib/queries/product';
import { useCategories } from '@/lib/queries/category';
import {
  useUpdateStorePage,
  useDeleteStorePage,
  usePageVersions,
  useCreatePageVersion,
  useUpdatePageVersion,
  usePublishPageVersion,
  useDeletePageVersion,
} from '@/lib/queries/storefront';
import { explainError } from '@/lib/explain-error';
import { BlockRenderer } from './blocks/BlockRenderer';
import { BlockInspector } from './blocks/inspectors';
import { BLOCK_REGISTRY, defaultDataFor } from './blocks/registry';
import { storeHost } from './lib/view-store-url';
import { ConfirmModal } from '@/features/products/ConfirmModal';

// Editor handles a single page row from the API. Local state holds
// `blocks` + page meta during editing; Save PATCHes the whole row.
// Dirty bit gates the Cancel-confirmation prompt.
export function PageEditor({ page, settings, pages = [], onSwitchPage, onClose }) {
  const { currentWorkspace } = useAuth();
  const workspaceId = currentWorkspace?.id;

  // Local editable state — initialised from the API row.
  const [blocks, setBlocks] = useState(page.blocks || []);
  const [title, setTitle] = useState(page.title || '');
  const [slug, setSlug] = useState(page.slug || '');
  const [isPublished, setIsPublished] = useState(page.is_published ?? true);

  const [selectedId, setSelectedId] = useState(page.blocks?.[0]?.id || null);
  const [viewport, setViewport] = useState('desktop');
  const [dirty, setDirty] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [newVersionOpen, setNewVersionOpen] = useState(false);

  // Versions for this page. The merchant edits the currently-selected
  // version's blocks. By default we open the live version, so existing
  // behaviour (edit the page directly) is unchanged.
  const versionsQ = usePageVersions(workspaceId, page.id);
  const versions = versionsQ.data || [];
  const liveVersion = versions.find((v) => v.status === 'live');
  const [editingVersionId, setEditingVersionId] = useState(null);
  // Sync to the live version once versions load — without doing it again
  // on every render (only when the editor opens or the page changes).
  useEffect(() => {
    if (!editingVersionId && liveVersion) setEditingVersionId(liveVersion.id);
  }, [liveVersion, editingVersionId]);
  // When the user switches versions in the dropdown, reload `blocks` from
  // that version so the preview reflects it. Drop dirty state on switch
  // (we confirm beforehand).
  useEffect(() => {
    if (!editingVersionId) return;
    const v = versions.find((x) => x.id === editingVersionId);
    if (!v) return;
    setBlocks(v.blocks || []);
    setDirty(false);
  }, [editingVersionId]); // eslint-disable-line react-hooks/exhaustive-deps

  const editingVersion = versions.find((v) => v.id === editingVersionId) || liveVersion;
  const editingLive = editingVersion?.status === 'live';

  const createVersion = useCreatePageVersion(workspaceId, page.id);
  const updateVersion = useUpdatePageVersion(workspaceId, page.id);
  const publishVersion = usePublishPageVersion(workspaceId, page.id);
  const deleteVersion = useDeletePageVersion(workspaceId, page.id);

  const productsQ = useProducts(workspaceId, { is_active: true, limit: 100 });
  const products = flattenProducts(productsQ);
  const categoriesQ = useCategories(workspaceId);
  const categories = categoriesQ.data || [];

  const updatePage = useUpdateStorePage(workspaceId);
  const deletePage = useDeleteStorePage(workspaceId);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, []);

  // Warn on browser/tab close or hard reload while there are unsaved edits.
  // The in-app Cancel button already shows our own ConfirmModal; this covers
  // the case where the user closes the tab, hits Cmd-W, or types a new URL
  // — the browser shows its native "Leave site?" prompt only when `dirty`.
  useEffect(() => {
    if (!dirty) return undefined;
    const handler = (e) => {
      e.preventDefault();
      e.returnValue = '';
      return '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [dirty]);

  const selected = useMemo(() => blocks.find((b) => b.id === selectedId), [blocks, selectedId]);

  const markDirty = () => setDirty(true);

  // ─── Block list mutations ───
  const updateBlock = (next) => {
    setBlocks((bs) => bs.map((b) => (b.id === next.id ? next : b)));
    markDirty();
  };
  const removeBlock = (id) => {
    setBlocks((bs) => bs.filter((b) => b.id !== id));
    setSelectedId((cur) => (cur === id ? null : cur));
    markDirty();
  };
  const duplicateBlock = (id) => {
    setBlocks((bs) => {
      const idx = bs.findIndex((b) => b.id === id);
      if (idx === -1) return bs;
      const original = bs[idx];
      const copy = {
        ...structuredClone(original),
        id: `tmp-${Math.random().toString(36).slice(2, 10)}`,
      };
      const next = [...bs];
      next.splice(idx + 1, 0, copy);
      setSelectedId(copy.id);
      return next;
    });
    markDirty();
  };
  const moveBlock = (id, dir) => {
    setBlocks((bs) => {
      const idx = bs.findIndex((b) => b.id === id);
      const nidx = dir === 'up' ? idx - 1 : idx + 1;
      if (idx < 0 || nidx < 0 || nidx >= bs.length) return bs;
      const next = [...bs];
      [next[idx], next[nidx]] = [next[nidx], next[idx]];
      return next;
    });
    markDirty();
  };
  const addBlock = (type) => {
    const id = `tmp-${Math.random().toString(36).slice(2, 10)}`;
    const block = { id, type, data: defaultDataFor(type), style: null };
    setBlocks((bs) => [...bs, block]);
    setSelectedId(id);
    setAddOpen(false);
    markDirty();
  };
  const onDragEnd = (result) => {
    if (!result.destination) return;
    const from = result.source.index;
    const to = result.destination.index;
    if (from === to) return;
    setBlocks((bs) => {
      const next = [...bs];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
    markDirty();
  };

  // Strip client-side temp ids so the server can mint real ULIDs for new
  // blocks. Server preserves ids that look like ULIDs.
  const serialiseBlocks = () =>
    blocks.map((b) => ({
      ...(isUlid(b.id) ? { id: b.id } : {}),
      type: b.type,
      data: b.data || {},
      ...(b.style ? { style: b.style } : {}),
    }));

  // ─── Save ───
  // When editing the LIVE version, we save through the page-level PATCH
  // (which mirrors to the live version on the server). When editing a
  // DRAFT, we save the blocks against the version itself — the live site
  // doesn't change until the draft is published.
  const save = async ({ publish } = {}) => {
    try {
      const serialised = serialiseBlocks();
      if (editingLive || !editingVersion) {
        const res = await updatePage.mutateAsync({
          id: page.id,
          title,
          slug,
          is_published: publish ?? isPublished,
          blocks: serialised,
        });
        const fresh = res?.data?.blocks || [];
        if (fresh.length === blocks.length) setBlocks(fresh);
      } else {
        // Draft path. Title/slug/is_published are page-level — they apply
        // regardless. Blocks go into the draft version, keeping the live
        // site untouched.
        if (title !== page.title || slug !== page.slug || (publish ?? isPublished) !== page.is_published) {
          await updatePage.mutateAsync({
            id: page.id,
            title,
            slug,
            is_published: publish ?? isPublished,
          });
        }
        const res = await updateVersion.mutateAsync({
          id: editingVersion.id,
          blocks: serialised,
        });
        const fresh = res?.data?.blocks || [];
        if (fresh.length === blocks.length) setBlocks(fresh);
      }
      setDirty(false);
      toast.success(publish === false ? 'Draft saved' : editingLive ? 'Page saved' : 'Working version saved');
    } catch (err) {
      toast.error(explainError(err, 'Failed to save page'));
    }
  };

  // ─── Publish a draft → live ───
  const handlePublishDraft = async () => {
    if (!editingVersion || editingLive) return;
    try {
      // Make sure any unsaved block edits land before promoting.
      if (dirty) {
        await updateVersion.mutateAsync({ id: editingVersion.id, blocks: serialiseBlocks() });
      }
      await publishVersion.mutateAsync(editingVersion.id);
      setDirty(false);
      toast.success(`"${editingVersion.name}" is now live`);
    } catch (err) {
      toast.error(explainError(err, 'Failed to publish version'));
    }
  };

  const cancel = () => {
    if (dirty) setConfirmCancel(true);
    else onClose?.();
  };

  const handleDelete = async () => {
    try {
      await deletePage.mutateAsync(page.id);
      toast.success('Page deleted');
      setConfirmDelete(false);
      onClose?.();
    } catch (err) {
      toast.error(explainError(err, 'Failed to delete page'));
    }
  };

  const isSingleton = ['home', 'cart', 'checkout'].includes(page.page_type) && page.slug === '';
  const showsNavFooter = page.page_type === 'home' || page.page_type === 'custom';

  return (
    <div className="pb-12 px-5">
      {/* Sticky header */}
      <div className="sticky top-0 z-30 -mx-5 px-5 bg-slate-100/90 backdrop-blur-md border-b border-slate-200/70">
        <div className="py-3 flex items-center gap-3 flex-wrap">
          <button
            onClick={cancel}
            className="w-9 h-9 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center text-slate-700"
          >
            <I.arrowLeft size={15} />
          </button>
          <div className="min-w-0 flex-1 flex items-center gap-2">
            {pages.length > 1 && onSwitchPage ? (
              <PageSwitcher
                pages={pages}
                currentId={page.id}
                onPick={(id) => {
                  if (id === page.id) return;
                  if (dirty && !window.confirm('You have unsaved changes. Switch pages anyway?')) return;
                  onSwitchPage(id);
                }}
              />
            ) : (
              <div className="min-w-0">
                <p className="text-xs text-slate-500">Storefront · Pages</p>
                <h1 className="text-xl font-bold text-slate-900 tracking-tight capitalize">
                  {title || page.page_type.replace('_', ' ')}
                </h1>
              </div>
            )}
          </div>

          {/* Viewport toggle */}
          <div className="inline-flex p-0.5 rounded-lg border border-slate-200 bg-white">
            {[
              { id: 'desktop', icon: I.layout, l: 'Desktop' },
              { id: 'tablet', icon: I.layoutGrid, l: 'Tablet' },
              { id: 'mobile', icon: I.smartphone, l: 'Mobile' },
            ].map((v) => (
              <button
                key={v.id}
                onClick={() => setViewport(v.id)}
                className={cn(
                  'px-2.5 h-8 rounded-md text-xs font-medium inline-flex items-center gap-1.5',
                  viewport === v.id ? 'bg-slate-900 text-white' : 'text-slate-500 hover:text-slate-900',
                )}
              >
                <v.icon size={12} /> {v.l}
              </button>
            ))}
          </div>

          {/* Version selector + status pill */}
          {versions.length > 0 && editingVersion ? (
            <VersionSwitcher
              versions={versions}
              currentId={editingVersion.id}
              dirty={dirty}
              onPick={(id) => setEditingVersionId(id)}
              onCreate={() => setNewVersionOpen(true)}
              onDelete={async (id) => {
                try {
                  await deleteVersion.mutateAsync(id);
                  toast.success('Working version deleted');
                  // If the deleted one was being edited, snap back to live.
                  if (id === editingVersionId && liveVersion) setEditingVersionId(liveVersion.id);
                } catch (err) {
                  toast.error(explainError(err, 'Failed to delete version'));
                }
              }}
            />
          ) : null}

          <div className="flex items-center gap-2 ml-auto">
            {dirty && (
              <span className="text-[11px] text-amber-700 bg-amber-50 px-2 py-1 rounded-md font-medium flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500" /> Unsaved
              </span>
            )}
            <Button variant="outline" onClick={cancel}>
              Cancel
            </Button>
            <Button
              variant="outline"
              disabled={updatePage.isPending || updateVersion.isPending}
              onClick={() => save({ publish: false })}
            >
              Save draft
            </Button>
            {editingLive ? (
              <Button
                onClick={() => save({ publish: true })}
                disabled={updatePage.isPending || updateVersion.isPending}
              >
                <I.checkCircle size={13} /> Publish
              </Button>
            ) : (
              <Button
                onClick={handlePublishDraft}
                disabled={publishVersion.isPending || updateVersion.isPending || updatePage.isPending}
              >
                <I.checkCircle size={13} /> Publish &amp; go live
              </Button>
            )}
          </div>
        </div>

        {/* "Editing a draft" banner — visitors keep seeing the live version
            until this draft is published. */}
        {!editingLive && editingVersion ? (
          <div className="pb-2.5 -mt-0.5">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-md bg-amber-50 border border-amber-100 text-[11px] text-amber-800">
              <I.alertTri size={11} className="shrink-0" />
              You&rsquo;re editing a working version —{' '}
              <span className="font-semibold">&ldquo;{editingVersion.name}&rdquo;</span>. Changes stay hidden
              until you publish. The live site is unaffected.
            </div>
          </div>
        ) : null}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr_320px] gap-5 mt-5 items-start">
        {/* LEFT — Blocks list (sticky + its own scroll, so the long preview
            doesn't push these controls off-screen) */}
        <div className="space-y-3 lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto pr-0.5 scrollbar-none">
          <BlocksListCard
            blocks={blocks}
            selectedId={selectedId}
            onSelect={setSelectedId}
            onAdd={() => setAddOpen(true)}
            onDragEnd={onDragEnd}
            onMove={moveBlock}
            onRemove={removeBlock}
          />
          <PageMetaCard
            page={page}
            title={title}
            slug={slug}
            isPublished={isPublished}
            onTitleChange={(v) => {
              setTitle(v);
              markDirty();
            }}
            onSlugChange={(v) => {
              setSlug(v);
              markDirty();
            }}
            onPublishedChange={(v) => {
              setIsPublished(v);
              markDirty();
            }}
            isSingleton={isSingleton}
          />
          {!isSingleton && (
            <Button
              variant="outline"
              size="sm"
              className="w-full text-rose-600 hover:bg-rose-50 hover:text-rose-700 border-rose-100"
              onClick={() => setConfirmDelete(true)}
            >
              <I.trash size={12} /> Delete page
            </Button>
          )}
        </div>

        {/* MIDDLE — Live preview. Behaves like a real browser frame: the
            URL bar pins to the top of the card and the page content inside
            scrolls independently. The card itself is sticky + height-bounded
            so it doesn't roll off-screen as the user reaches the bottom of
            a long page. Matches the left rail / right inspector pattern. */}
        <div className="rounded-xl border border-slate-200 overflow-hidden bg-white shadow-sm lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] flex flex-col">
          <div className="shrink-0 px-3 py-2 border-b border-slate-100 bg-slate-50/60 flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-300" />
            <span className="w-1.5 h-1.5 rounded-full bg-amber-300" />
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-300" />
            <div className="mx-2 flex-1 max-w-md h-5 px-2 rounded text-[10px] font-mono flex items-center gap-1.5 bg-white border border-slate-200 text-slate-600">
              <I.lock size={9} />
              {storeHost({ settings, workspace: currentWorkspace })}
              {pagePathOf(page, slug)}
            </div>
            <span className="text-[10px] font-mono text-slate-400">{viewport}</span>
          </div>
          <div className="flex-1 overflow-y-auto bg-slate-50">
            <div
              className="mx-auto bg-white transition-all"
              style={{
                maxWidth: viewport === 'desktop' ? '100%' : viewport === 'tablet' ? 720 : 380,
              }}
            >
              <BlockRenderer
                blocks={blocks}
                navigation={showsNavFooter}
                footer={showsNavFooter}
                settings={settings}
                products={products}
                categories={categories}
                onBlockClick={setSelectedId}
                selectedId={selectedId}
              />
              {blocks.length === 0 ? (
                <div className="py-24 text-center">
                  <I.layers size={28} className="mx-auto text-slate-300 mb-3" />
                  <p className="text-sm text-slate-500">No blocks yet.</p>
                  <Button variant="outline" size="sm" className="mt-3" onClick={() => setAddOpen(true)}>
                    <I.plus size={12} /> Add a block
                  </Button>
                </div>
              ) : null}
            </div>
          </div>
        </div>

        {/* RIGHT — Inspector (sticky + independently scrollable, mirrors
            the left rail so tall inspectors don't lock the page scroll). */}
        <aside className="lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto pl-0.5 scrollbar-none">
          <div>
            {selected ? (
              <BlockInspector
                block={selected}
                onUpdate={updateBlock}
                onDelete={() => removeBlock(selected.id)}
                onDuplicate={() => duplicateBlock(selected.id)}
                products={products}
                categories={categories}
              />
            ) : (
              <div className="rounded-xl border border-slate-200 bg-white p-6 text-center">
                <I.layers size={20} className="mx-auto text-slate-300 mb-2" />
                <p className="text-sm text-slate-500">Pick a block to edit its content and style.</p>
              </div>
            )}
          </div>
        </aside>
      </div>

      <AddBlockModal open={addOpen} onClose={() => setAddOpen(false)} onPick={addBlock} />

      <ConfirmModal
        open={confirmCancel}
        onClose={() => setConfirmCancel(false)}
        onConfirm={() => {
          setConfirmCancel(false);
          onClose?.();
        }}
        title="Discard changes?"
        description="Unsaved edits will be lost."
        confirmLabel="Discard"
        tone="amber"
      />

      <ConfirmModal
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={handleDelete}
        title="Delete page?"
        description="This page and all its blocks will be removed. You can re-create it later."
        confirmLabel="Delete"
        tone="red"
      />

      <NewVersionModal
        open={newVersionOpen}
        pageTitle={page.title || page.page_type}
        saving={createVersion.isPending}
        onClose={() => setNewVersionOpen(false)}
        onCreate={async (name) => {
          try {
            const res = await createVersion.mutateAsync({ name });
            setNewVersionOpen(false);
            setEditingVersionId(res?.data?.id);
            toast.success('Working version created');
          } catch (err) {
            toast.error(explainError(err, 'Failed to create version'));
          }
        }}
      />
    </div>
  );
}

function isUlid(id) {
  return typeof id === 'string' && /^[0-9A-HJKMNP-TV-Z]{26}$/i.test(id);
}

function pagePathOf(page, currentSlug) {
  const slug = currentSlug ?? page.slug ?? '';
  if (page.page_type === 'home') return '/';
  if (page.page_type === 'cart') return '/cart';
  if (page.page_type === 'checkout') return '/checkout';
  if (page.page_type === 'custom') return `/${slug}`;
  if (page.page_type === 'category') return slug ? `/category/${slug}` : '/category';
  if (page.page_type === 'product') return slug ? `/product/${slug}` : '/product';
  return '/';
}

// ─── Sub-cards ───
function BlocksListCard({ blocks, selectedId, onSelect, onAdd, onDragEnd, onMove, onRemove }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
      <div className="flex items-center justify-between px-3 py-2.5 border-b border-slate-100">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Blocks</p>
        <button
          onClick={onAdd}
          className="text-xs text-slate-700 hover:text-slate-900 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md hover:bg-slate-100"
        >
          <I.plus size={12} /> Add
        </button>
      </div>
      <DragDropContext onDragEnd={onDragEnd}>
        <Droppable droppableId="blocks">
          {(provided) => (
            <div
              ref={provided.innerRef}
              {...provided.droppableProps}
              className="py-1.5 px-1.5 space-y-0.5 min-h-[40px]"
            >
              {blocks.map((b, i) => {
                const reg = BLOCK_REGISTRY.find((r) => r.type === b.type);
                const Ic = (reg && I[reg.icon]) || I.file;
                const isSel = selectedId === b.id;
                return (
                  <Draggable key={b.id} draggableId={b.id} index={i}>
                    {(draggable, snapshot) => (
                      <div
                        ref={draggable.innerRef}
                        {...draggable.draggableProps}
                        onClick={() => onSelect(b.id)}
                        className={cn(
                          'group flex items-center gap-2 px-2 py-1.5 rounded-md cursor-pointer transition-colors',
                          isSel ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-50',
                          snapshot.isDragging && 'shadow-lg ring-2 ring-slate-900',
                        )}
                      >
                        <span {...draggable.dragHandleProps} className="cursor-grab active:cursor-grabbing">
                          <I.grip size={11} className={cn(isSel ? 'text-white/50' : 'text-slate-300')} />
                        </span>
                        <Ic size={12} className={cn(isSel ? 'text-white/80' : 'text-slate-500')} />
                        <span className="text-xs font-medium flex-1 truncate">{reg?.label || b.type}</span>
                        <span className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                          <SmallButton
                            dark={isSel}
                            disabled={i === 0}
                            onClick={(e) => {
                              e.stopPropagation();
                              onMove(b.id, 'up');
                            }}
                          >
                            <I.chevUp size={11} />
                          </SmallButton>
                          <SmallButton
                            dark={isSel}
                            disabled={i === blocks.length - 1}
                            onClick={(e) => {
                              e.stopPropagation();
                              onMove(b.id, 'down');
                            }}
                          >
                            <I.chevDown size={11} />
                          </SmallButton>
                          <SmallButton
                            dark={isSel}
                            onClick={(e) => {
                              e.stopPropagation();
                              onRemove(b.id);
                            }}
                          >
                            <I.trash size={11} />
                          </SmallButton>
                        </span>
                      </div>
                    )}
                  </Draggable>
                );
              })}
              {provided.placeholder}
              {blocks.length === 0 && (
                <p className="px-3 py-3 text-xs text-slate-400 text-center">No blocks. Click Add to start.</p>
              )}
            </div>
          )}
        </Droppable>
      </DragDropContext>
    </div>
  );
}

function SmallButton({ onClick, disabled, dark, children }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'w-5 h-5 rounded inline-flex items-center justify-center disabled:opacity-30',
        dark ? 'text-white hover:bg-white/15' : 'text-slate-500 hover:bg-slate-200',
      )}
    >
      {children}
    </button>
  );
}

function PageMetaCard({
  page,
  title,
  slug,
  isPublished,
  onTitleChange,
  onSlugChange,
  onPublishedChange,
  isSingleton,
}) {
  const slugEditable = page.page_type === 'custom' || page.page_type === 'category';
  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="px-3 py-2.5 border-b border-slate-100">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Page</p>
      </div>
      <div className="p-3 space-y-3">
        <div>
          <Label className="mb-1.5 block text-xs">Title</Label>
          <Input value={title} onChange={(e) => onTitleChange(e.target.value)} placeholder="Untitled" />
        </div>
        {slugEditable && (
          <div>
            <Label className="mb-1.5 block text-xs">URL slug</Label>
            <Input
              value={slug}
              onChange={(e) => onSlugChange(e.target.value.toLowerCase().replace(/[^a-z0-9-]+/g, '-'))}
              placeholder="about"
            />
          </div>
        )}
        <div className="flex items-center justify-between pt-1">
          <div>
            <Label className="block text-xs">Published</Label>
            <p className="text-[11px] text-slate-400 mt-0.5">
              {isPublished ? 'Visible to visitors' : 'Hidden from visitors'}
            </p>
          </div>
          <Switch checked={isPublished} onCheckedChange={onPublishedChange} />
        </div>
        {isSingleton && (
          <p className="text-[11px] text-slate-400 leading-relaxed border-t border-slate-100 pt-2">
            This is a default page and can't be deleted.
          </p>
        )}
      </div>
    </div>
  );
}

// Page-switcher dropdown in the editor header. Lets the merchant jump
// between pages (home / product / category / cart / checkout / each
// custom page) without going back to the Pages tab. The parent passes the
// full pages list and a callback; the editor remounts when the id changes.
const SWITCHER_TYPE_ICONS = {
  home: 'home',
  product: 'pkg',
  category: 'tag',
  cart: 'cart',
  checkout: 'card',
  custom: 'file',
};
const SWITCHER_TYPE_LABELS = {
  home: 'Home',
  product: 'Product',
  category: 'Category',
  cart: 'Cart',
  checkout: 'Checkout',
  custom: 'Custom',
};

function pagePathForSwitcher(p) {
  if (p.page_type === 'home') return '/';
  if (p.page_type === 'cart') return '/cart';
  if (p.page_type === 'checkout') return '/checkout';
  if (p.page_type === 'custom') return `/${p.slug}`;
  if (p.page_type === 'category') return p.slug ? `/category/${p.slug}` : '/category';
  if (p.page_type === 'product') return p.slug ? `/product/${p.slug}` : '/product';
  return '/';
}

function PageSwitcher({ pages, currentId, onPick }) {
  const [open, setOpen] = useState(false);
  const current = pages.find((p) => p.id === currentId) || pages[0];
  const CurrentIcon = (current && I[SWITCHER_TYPE_ICONS[current.page_type] || 'file']) || I.file;
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="inline-flex items-center gap-2 h-9 pl-2.5 pr-2 rounded-lg border border-slate-200 bg-white text-sm font-semibold text-slate-900 hover:border-slate-300 min-w-[180px]"
      >
        <CurrentIcon size={14} className="text-slate-500" />
        <span className="flex-1 text-left truncate capitalize">
          {current?.title || SWITCHER_TYPE_LABELS[current?.page_type] || 'Page'}
        </span>
        <I.chevDown size={13} className="opacity-60" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div className="absolute left-14 top-14 mt-1 w-72 bg-white rounded-xl border border-slate-200 shadow-xl z-40 overflow-hidden">
            <div className="px-3 py-2 border-b border-slate-100">
              <p className="text-[10px] font-mono uppercase tracking-wider text-slate-400">Edit page</p>
            </div>
            <div className="py-1 max-h-80 overflow-y-auto">
              {pages.map((p) => {
                const PIc = I[SWITCHER_TYPE_ICONS[p.page_type] || 'file'] || I.file;
                const isCurrent = p.id === currentId;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      onPick(p.id);
                    }}
                    className={cn(
                      'w-full text-left px-3 py-2 hover:bg-slate-50 flex items-center gap-2.5',
                      isCurrent && 'bg-slate-50',
                    )}
                  >
                    <PIc size={14} className="text-slate-500 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-900 flex items-center gap-1.5">
                        {p.title || SWITCHER_TYPE_LABELS[p.page_type]}
                        {!p.is_published && (
                          <span className="text-[9px] font-mono uppercase tracking-wider text-amber-700">
                            draft
                          </span>
                        )}
                      </p>
                      <p className="text-[10px] font-mono text-slate-400 truncate">
                        {pagePathForSwitcher(p)}
                      </p>
                    </div>
                    {isCurrent && <I.check size={13} className="text-slate-900" />}
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}
    </>
  );
}

function VersionSwitcher({ versions, currentId, dirty, onPick, onCreate, onDelete }) {
  const [open, setOpen] = useState(false);
  const current = versions.find((v) => v.id === currentId) || versions[0];
  const editingLive = current?.status === 'live';

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={cn(
          'inline-flex items-center gap-2 h-9 px-3 rounded-lg border text-sm font-medium transition-colors',
          editingLive
            ? 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
            : 'bg-amber-50 border-amber-200 text-amber-800',
        )}
      >
        <span className={cn('w-1.5 h-1.5 rounded-full', editingLive ? 'bg-emerald-500' : 'bg-amber-500')} />
        {editingLive ? 'Live' : current?.name || 'Draft'}
        <I.chevDown size={13} className="opacity-60" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div className="absolute left-0 top-full mt-1 w-72 bg-white rounded-xl border border-slate-200 shadow-xl z-40 overflow-hidden">
            <div className="px-3 py-2 border-b border-slate-100">
              <p className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                Versions of this page
              </p>
            </div>
            <div className="py-1 max-h-72 overflow-y-auto">
              {versions
                .filter((v) => v.status !== 'archived')
                .map((v) => {
                  const isCurrent = v.id === currentId;
                  return (
                    <div
                      key={v.id}
                      className={cn(
                        'group w-full px-3 py-2 hover:bg-slate-50 flex items-center gap-2.5',
                        isCurrent && 'bg-slate-50',
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setOpen(false);
                          if (v.id === currentId) return;
                          if (dirty && !window.confirm('Discard unsaved edits and switch?')) return;
                          onPick(v.id);
                        }}
                        className="flex-1 min-w-0 text-left flex items-center gap-2.5"
                      >
                        <span
                          className={cn(
                            'w-1.5 h-1.5 rounded-full shrink-0',
                            v.status === 'live' ? 'bg-emerald-500' : 'bg-amber-500',
                          )}
                        />
                        <span className="flex-1 min-w-0">
                          <span className="text-sm font-medium text-slate-900 flex items-center gap-1.5">
                            {v.name}
                            {v.status === 'live' && (
                              <span className="text-[9px] font-mono uppercase tracking-wider text-emerald-700 bg-emerald-50 px-1 rounded">
                                live
                              </span>
                            )}
                          </span>
                        </span>
                        {isCurrent && <I.check size={13} className="text-slate-900" />}
                      </button>
                      {v.status !== 'live' && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (!window.confirm(`Delete "${v.name}"? This can't be undone.`)) return;
                            setOpen(false);
                            onDelete?.(v.id);
                          }}
                          title="Delete working version"
                          className="w-6 h-6 rounded text-slate-400 hover:bg-rose-50 hover:text-rose-600 inline-flex items-center justify-center opacity-0 group-hover:opacity-100"
                        >
                          <I.trash size={11} />
                        </button>
                      )}
                    </div>
                  );
                })}
            </div>
            <div className="p-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onCreate();
                }}
                className="w-full inline-flex items-center justify-center gap-1.5 h-8 rounded-md bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
              >
                <I.plus size={12} /> New working version
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function NewVersionModal({ open, pageTitle, saving, onClose, onCreate }) {
  const [name, setName] = useState('');
  useEffect(() => {
    if (open) setName('');
  }, [open]);
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="New working version"
      description={`Create a hidden copy of ${pageTitle || 'this page'} to redesign without affecting the live site.`}
      icon={<I.layers size={16} />}
      tone="blue"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={() => name.trim() && onCreate(name.trim())} disabled={!name.trim() || saving}>
            Create &amp; edit
          </Button>
        </>
      }
    >
      <Label className="mb-1.5 block">Version name</Label>
      <Input
        autoFocus
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="e.g. Winter campaign, 2026 redesign"
        onKeyDown={(e) => {
          if (e.key === 'Enter' && name.trim() && !saving) onCreate(name.trim());
        }}
      />
      <p className="text-[11px] text-slate-500 mt-2 leading-relaxed">
        It starts as a copy of the live version. Publish it later to make it the live site.
      </p>
    </Modal>
  );
}

function AddBlockModal({ open, onClose, onPick }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Add a block"
      description="Click a block to add it to the end of the page."
      size="xl"
      icon={<I.plus size={16} />}
    >
      <div className="grid grid-cols-2 gap-2">
        {BLOCK_REGISTRY.map((t) => {
          const Ic = I[t.icon] || I.file;
          return (
            <button
              key={t.type}
              onClick={() => onPick(t.type)}
              className="text-left p-3 rounded-lg border border-slate-200 hover:border-slate-900 hover:bg-slate-50 transition-colors"
            >
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-md bg-slate-100 text-slate-700 flex items-center justify-center">
                  <Ic size={14} />
                </div>
                <p className="text-sm font-semibold text-slate-900">{t.label}</p>
              </div>
              <p className="text-[11px] text-slate-500 mt-1.5 leading-relaxed">{t.desc}</p>
            </button>
          );
        })}
      </div>
    </Modal>
  );
}

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import { toast } from 'sonner';
import { normalizeDocument, sectionDefaults, DEFAULT_THEME, sectionVisibility } from '@elvera/shared';
import { I } from '@/components/ui/icon';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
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
  useUpdateStoreSettings,
  usePageVersions,
  useCreatePageVersion,
  useUpdatePageVersion,
  usePublishPageVersion,
  useDeletePageVersion,
} from '@/lib/queries/storefront';
import {
  useSavedSections,
  useSaveSection,
  useDeleteSavedSection,
  useInstantiateSavedSection,
} from '@/lib/queries/saved-sections';
import { useStorefrontEdit } from '@/lib/queries/ai';
import { explainError } from '@/lib/explain-error';
import { StoreDocument } from './document/StoreDocument';
import { resolveTheme } from './document/theme';
import { SECTION_REGISTRY, SECTION_GROUPS, sectionMeta } from './document/registry';
import {
  SectionInspector,
  ThemeInspector,
  AnnouncementInspector,
  HeaderInspector,
  FooterInspector,
} from './document/inspectors';
import { SystemSectionPreview } from './blocks/SystemSectionPreview';
import { storeHost } from './lib/view-store-url';
import { templatesFor } from './lib/page-templates';
import { CreatePageModal } from './tabs/PagesTab';
import { ConfirmModal } from '@/features/products/ConfirmModal';
import { UnsavedChangesGuard } from '@/lib/UnsavedChangesGuard';
import { AiAssistantPanel } from './AiAssistantPanel';

// How long the editor stays quiet before an autosave fires. Long enough
// that ordinary typing doesn't trigger a write per word, short enough that
// "it saves itself" is believable.
const AUTOSAVE_DELAY_MS = 1500;

/**
 * Storefront page editor — the section/theme document model.
 *
 *   left   layers (announcement / header / sections / footer / theme)
 *   middle WYSIWYG canvas (the real StoreDocument renderer)
 *   right  inspector for the current selection
 *
 * Page sections save to the page (or the draft version being edited);
 * theme + announcement + header + footer are store-wide and save to
 * store_settings. Undo/redo covers section edits (Cmd/Ctrl+Z).
 */
export function PageEditor({ page, settings, pages = [], initialVersionId = null, onSwitchPage, onClose }) {
  const { currentWorkspace } = useAuth();
  const workspaceId = currentWorkspace?.id;

  // ── Page document state ──
  const [sections, setSectionsRaw] = useState(() => normalizeDocument(page.blocks));
  const [title, setTitle] = useState(page.title || '');
  const [slug, setSlug] = useState(page.slug || '');
  const [isPublished, setIsPublished] = useState(page.is_published ?? true);
  // Per-page SEO overrides (EPIC 13.10). '' means "inherit the store
  // default", which is exactly what the API stores as NULL.
  const [seo, setSeo] = useState(() => ({
    seo_title: page.seo_title || '',
    seo_description: page.seo_description || '',
    og_image_url: page.og_image_url || '',
  }));
  const [dirty, setDirty] = useState(false);

  // ── Chrome (theme + announcement + header + footer) ──
  // A working version can STAGE its own chrome (a theme redesign). When
  // editing such a version we read/write the chrome on the version itself;
  // the live version (and plain drafts) use the global store settings.
  const settingsChrome = () => ({
    theme: settings?.theme || null,
    announcement: settings?.announcement || null,
    storefront_header: settings?.storefront_header || null,
    storefront_footer: settings?.storefront_footer || null,
  });
  const chromeForVersion = (v) => {
    const c = v && v.status !== 'live' ? v.chrome : null;
    return c
      ? {
          theme: c.theme ?? null,
          announcement: c.announcement ?? null,
          storefront_header: c.storefront_header ?? null,
          storefront_footer: c.storefront_footer ?? null,
        }
      : settingsChrome();
  };
  const [chrome, setChrome] = useState(settingsChrome);
  const [chromeDirty, setChromeDirty] = useState(false);
  const liveSettings = {
    ...settings,
    ...chrome,
    // Same fallback the public store applies: no storefront logo → use the
    // workspace logo, so the canvas matches what visitors see.
    store_logo: settings?.store_logo || currentWorkspace?.logo_url || null,
    store_name: settings?.store_name || currentWorkspace?.name || '',
  };
  const theme = resolveTheme(liveSettings);

  // ── Selection ──
  // { kind: 'section', id, blockId } | { kind: 'announcement'|'header'|'footer'|'theme' } | null
  const [sel, setSel] = useState(null);
  const [viewport, setViewport] = useState('desktop');
  const [addAt, setAddAt] = useState(null); // index to insert at, or null
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [newVersionOpen, setNewVersionOpen] = useState(false);
  const [newPageOpen, setNewPageOpen] = useState(false);
  // Focus mode — hide the Layers and Inspector side panels so the canvas
  // fills the width and the whole page reads like a real preview, while
  // still being editable. Toggled from the toolbar.
  const [focusMode, setFocusMode] = useState(false);
  // 'idle' | 'unsaved' | 'saving' | 'saved' | 'error' — drives the status
  // pill that replaced the old static "Unsaved" badge (EPIC 13.4).
  const [saveState, setSaveState] = useState('idle');
  const savingRef = useRef(false);
  // The section being saved to the reusable library, or null (EPIC 13.11).
  const [saveSectionFor, setSaveSectionFor] = useState(null);
  const [aiGenerating, setAiGenerating] = useState(false);
  const [templatesOpen, setTemplatesOpen] = useState(false);

  // ── Undo / redo (sections only) ──
  const history = useRef({ past: [], future: [] });
  const setSections = useCallback((updater, { record = true } = {}) => {
    setSectionsRaw((cur) => {
      const next = typeof updater === 'function' ? updater(cur) : updater;
      // StrictMode invokes updaters twice with the same `cur` — dedupe by
      // reference so each edit records exactly one history entry.
      if (record && next !== cur && history.current.past[history.current.past.length - 1] !== cur) {
        history.current.past.push(cur);
        if (history.current.past.length > 60) history.current.past.shift();
        history.current.future = [];
      }
      return next;
    });
    if (record) setDirty(true);
  }, []);
  const undo = useCallback(() => {
    const { past, future } = history.current;
    if (!past.length) return;
    setSectionsRaw((cur) => {
      future.push(cur);
      return past.pop();
    });
    setDirty(true);
  }, []);
  const redo = useCallback(() => {
    const { past, future } = history.current;
    if (!future.length) return;
    setSectionsRaw((cur) => {
      past.push(cur);
      return future.pop();
    });
    setDirty(true);
  }, []);
  useEffect(() => {
    const onKey = (e) => {
      const mod = e.metaKey || e.ctrlKey;
      if (!mod || e.key.toLowerCase() !== 'z') return;
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      e.preventDefault();
      if (e.shiftKey) redo();
      else undo();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [undo, redo]);

  // ── Versions (unchanged behaviour from the block editor) ──
  const versionsQ = usePageVersions(workspaceId, page.id);
  const versions = useMemo(() => versionsQ.data || [], [versionsQ.data]);
  const liveVersion = versions.find((v) => v.status === 'live');
  const [editingVersionId, setEditingVersionId] = useState(null);
  // Pick the starting version once the list arrives:
  //   1. An explicit ?version= deep link (e.g. "Use theme" → starter draft).
  //   2. Smart default: when the LIVE version is empty but a draft exists,
  //      open the newest draft — an empty canvas with content one dropdown
  //      away is the single most confusing state this editor can show.
  //   3. Otherwise: the live version.
  useEffect(() => {
    if (editingVersionId || versions.length === 0) return;
    const requested = initialVersionId && versions.find((v) => v.id === initialVersionId);
    const newestDraft = versions.find((v) => v.status === 'draft'); // list is live-first, drafts by recency
    const liveIsEmpty = (liveVersion?.blocks?.length || 0) === 0;
    const target = requested || (liveIsEmpty && newestDraft) || liveVersion;
    if (target) setEditingVersionId(target.id);
  }, [versions, liveVersion, editingVersionId, initialVersionId]);
  const versionLoadedRef = useRef(false);
  useEffect(() => {
    if (!editingVersionId) return;
    const v = versions.find((x) => x.id === editingVersionId);
    if (!v) return;
    // The FIRST load is the auto-selected live version, whose blocks mirror
    // page.blocks we already initialised from — reloading would wipe any
    // edits the merchant made while the versions query was in flight.
    if (!versionLoadedRef.current) {
      versionLoadedRef.current = true;
      if (v.status === 'live') return;
    }
    setSectionsRaw(normalizeDocument(v.blocks));
    // Load the chrome this version staged (a theme redesign) so the canvas
    // previews the version's own theme; live versions inherit live settings.
    setChrome(chromeForVersion(v));
    setChromeDirty(false);
    history.current = { past: [], future: [] };
    setDirty(false);
    setSel(null);
  }, [editingVersionId]); // eslint-disable-line react-hooks/exhaustive-deps
  const editingVersion = versions.find((v) => v.id === editingVersionId) || liveVersion;
  const editingLive = editingVersion?.status === 'live';

  const createVersion = useCreatePageVersion(workspaceId, page.id);
  const updateVersion = useUpdatePageVersion(workspaceId, page.id);
  const publishVersion = usePublishPageVersion(workspaceId, page.id);
  const deleteVersion = useDeletePageVersion(workspaceId, page.id);

  // ── Data for commerce sections ──
  const productsQ = useProducts(workspaceId, { visible_website: true, limit: 100 });
  const products = flattenProducts(productsQ);
  const categoriesQ = useCategories(workspaceId);
  const categories = categoriesQ.data || [];

  const updatePage = useUpdateStorePage(workspaceId);
  const deletePage = useDeleteStorePage(workspaceId);
  const updateSettings = useUpdateStoreSettings(workspaceId);
  const instantiateSection = useInstantiateSavedSection(workspaceId);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, []);

  const selectedSection = useMemo(
    () => (sel?.kind === 'section' ? sections.find((s) => s.id === sel.id) : null),
    [sel, sections],
  );

  // ── Section operations ──
  const updateSection = (next) => setSections((cur) => cur.map((s) => (s.id === next.id ? next : s)));
  const removeSection = (id) => {
    setSections((cur) => cur.filter((s) => s.id !== id));
    setSel((cur) => (cur?.kind === 'section' && cur.id === id ? null : cur));
  };
  const duplicateSection = (id) => {
    // Mint the copy outside the updater — StrictMode double-invokes
    // updaters, and the selection must match the committed copy's id.
    const idx = sections.findIndex((s) => s.id === id);
    if (idx === -1) return;
    const copy = structuredClone(sections[idx]);
    copy.id = `tmp-${Math.random().toString(36).slice(2, 10)}`;
    copy.blocks = (copy.blocks || []).map((b) => ({
      ...b,
      id: `tmp-${Math.random().toString(36).slice(2, 10)}`,
    }));
    setSections((cur) => {
      const at = cur.findIndex((s) => s.id === id);
      if (at === -1) return cur;
      const next = [...cur];
      next.splice(at + 1, 0, copy);
      return next;
    });
    setSel({ kind: 'section', id: copy.id });
  };
  const moveSection = (id, dir) => {
    setSections((cur) => {
      const idx = cur.findIndex((s) => s.id === id);
      const j = idx + dir;
      if (idx < 0 || j < 0 || j >= cur.length) return cur;
      const next = [...cur];
      [next[idx], next[j]] = [next[j], next[idx]];
      return next;
    });
  };
  const insertSection = (type, at) => {
    const section = sectionDefaults(type);
    setSections((cur) => {
      const next = [...cur];
      next.splice(at ?? next.length, 0, section);
      return next;
    });
    setSel({ kind: 'section', id: section.id });
    setAddAt(null);
  };
  // ── Reusable sections (EPIC 13.11) ──
  // Instantiating server-side means the clone arrives with real ULIDs, so
  // it survives the next save without the tmp- → ULID re-mint that would
  // move the merchant's selection.
  const insertSavedSection = async (savedId, at) => {
    try {
      const section = await instantiateSection.mutateAsync(savedId);
      setSections((cur) => {
        const next = [...cur];
        next.splice(at ?? next.length, 0, section);
        return next;
      });
      setSel({ kind: 'section', id: section.id });
      setAddAt(null);
      toast.success('Section inserted');
    } catch (err) {
      toast.error(explainError(err, 'Failed to insert section'));
    }
  };

  // ── AI section generation at the cursor (EPIC 13.16) ──
  const storefrontEdit = useStorefrontEdit(workspaceId);
  const generateSection = async (prompt, at) => {
    setAiGenerating(true);
    try {
      const res = await storefrontEdit.mutateAsync({
        page_id: page.id,
        instruction: `Add one section: ${prompt}`,
        blocks: sections,
        insert_at: at ?? sections.length,
      });
      // The server has already validated every section it returns against
      // the same schema the editor saves through, so this is safe to drop
      // straight into the working document.
      setSections(() => normalizeDocument(res?.data?.blocks || sections));
      setAddAt(null);
      toast.success(res?.data?.summary || 'Section generated');
    } catch (err) {
      toast.error(explainError(err, 'Could not generate that section'));
    } finally {
      setAiGenerating(false);
    }
  };

  // One handler for both Droppables — the Layers list and the canvas
  // reorder the same array, so a drag in either is the same operation.
  const onDragEnd = (result) => {
    if (!result.destination) return;
    if (result.source.droppableId !== result.destination.droppableId) return;
    const from = result.source.index;
    const to = result.destination.index;
    if (from === to) return;
    setSections((cur) => {
      const next = [...cur];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
  };

  // ── Inline canvas editing (EPIC 13.1) ──
  // Commits a single text field, either on an inner block or in the
  // section's own settings. Goes through setSections so the edit joins the
  // undo history and marks the page dirty exactly like an inspector edit.
  const editText = useCallback(
    ({ sectionId, blockId, field, value }) => {
      setSections((cur) =>
        cur.map((s) => {
          if (s.id !== sectionId) return s;
          if (blockId) {
            // A block inside a `columns` section lives one level down.
            if (Array.isArray(s.settings?.cols)) {
              return {
                ...s,
                settings: {
                  ...s.settings,
                  cols: s.settings.cols.map((col) => ({
                    ...col,
                    blocks: (col.blocks || []).map((b) => (b.id === blockId ? { ...b, [field]: value } : b)),
                  })),
                },
              };
            }
            return {
              ...s,
              blocks: (s.blocks || []).map((b) => (b.id === blockId ? { ...b, [field]: value } : b)),
            };
          }
          return { ...s, settings: { ...(s.settings || {}), [field]: value } };
        }),
      );
    },
    [setSections],
  );

  // ── Chrome operations ──
  const patchChrome = (key, value) => {
    setChrome((cur) => ({ ...cur, [key]: value }));
    setChromeDirty(true);
  };

  // ── Save ──
  // Drop link rows the merchant left without a label — the schema requires
  // labels, and one empty "Add link" row shouldn't fail the whole save.
  const sanitizedChrome = () => {
    const c = structuredClone(chrome);
    if (c.storefront_header?.menu) {
      c.storefront_header.menu = c.storefront_header.menu.filter((l) => l.label?.trim());
    }
    if (c.storefront_footer?.columns) {
      c.storefront_footer.columns = c.storefront_footer.columns.map((col) => ({
        ...col,
        links: (col.links || []).filter((l) => l.label?.trim()),
      }));
    }
    return c;
  };

  const saveChrome = async () => {
    if (!chromeDirty) return;
    const c = sanitizedChrome();
    const chromePayload = {
      theme: c.theme,
      announcement: c.announcement,
      storefront_header: c.storefront_header,
      storefront_footer: c.storefront_footer,
    };
    if (editingLive || !editingVersion) {
      // Editing the LIVE version → chrome applies to the live store now.
      // Keep the legacy global_* fields in sync with scheme s1 so non-
      // document surfaces (system page chrome, emails) follow the theme.
      await updateSettings.mutateAsync({
        ...chromePayload,
        ...(c.theme
          ? {
              global_font: c.theme.bodyFont,
              global_heading_color: c.theme.schemes[0].text,
              global_body_color: c.theme.schemes[0].text,
            }
          : {}),
      });
    } else {
      // Editing a working version → stage the chrome on the version. The
      // live store is untouched until this version is published.
      await updateVersion.mutateAsync({ id: editingVersion.id, chrome: chromePayload });
    }
    setChromeDirty(false);
  };

  // Re-select what the merchant had selected after the server re-mints
  // tmp- ids into real ULIDs (ids change, positions don't).
  const reselectByIndex = (nextSections) => {
    setSel((cur) => {
      if (cur?.kind !== 'section') return cur;
      const idx = sections.findIndex((s) => s.id === cur.id);
      const next = nextSections[idx];
      return next ? { kind: 'section', id: next.id } : null;
    });
  };

  const save = async ({ publish, silent } = {}) => {
    try {
      if (silent) setSaveState('saving');
      await saveChrome();
      // `is_published` is only ever forced by the explicit Publish button —
      // "Save draft" must never unpublish a live page.
      const nextPublished = publish === true ? true : isPublished;
      if (editingLive || !editingVersion) {
        const res = await updatePage.mutateAsync({
          id: page.id,
          title,
          slug,
          is_published: nextPublished,
          blocks: sections,
          ...seo,
        });
        const fresh = normalizeDocument(res?.data?.blocks || sections);
        setSectionsRaw(fresh);
        reselectByIndex(fresh);
        setIsPublished(res?.data?.is_published ?? nextPublished);
      } else {
        // Page-level metadata (title, slug, SEO) is not staged on a working
        // version — it describes the page's identity, not the design being
        // drafted — so it saves straight through.
        await updatePage.mutateAsync({
          id: page.id,
          title,
          slug,
          is_published: nextPublished,
          ...seo,
        });
        const res = await updateVersion.mutateAsync({ id: editingVersion.id, blocks: sections });
        const fresh = normalizeDocument(res?.data?.blocks || sections);
        setSectionsRaw(fresh);
        reselectByIndex(fresh);
      }
      setDirty(false);
      // Autosave stays quiet — the status pill is the feedback. A toast on
      // every pause in typing would be noise, not reassurance.
      if (silent) setSaveState('saved');
      else
        toast.success(
          publish === false ? 'Draft saved' : editingLive ? 'Page saved' : 'Working version saved',
        );
      return true;
    } catch (err) {
      // Autosave surfaces failures in the status pill with a retry; the
      // explicit buttons keep their toast.
      if (silent) setSaveState('error');
      else toast.error(explainError(err, 'Failed to save page'));
      return false;
    }
  };

  // ── Autosave (EPIC 13.4) ──
  // Only while editing a WORKING VERSION. On the live version `save()`
  // writes straight through to the live blocks and busts the public cache,
  // so autosaving there would push every pause in typing to production —
  // the merchant keeps the explicit Save/Publish buttons instead.
  const canAutosave = Boolean(editingVersion && !editingLive);
  const saveRef = useRef(save);
  saveRef.current = save;

  useEffect(() => {
    if (!canAutosave || !(dirty || chromeDirty)) return undefined;
    setSaveState('unsaved');
    const t = setTimeout(() => {
      // A save already in flight will pick up the newer state on its next
      // pass; starting a second one races two writes at the same row.
      if (savingRef.current) return;
      savingRef.current = true;
      saveRef.current({ publish: false, silent: true }).finally(() => {
        savingRef.current = false;
      });
    }, AUTOSAVE_DELAY_MS);
    return () => clearTimeout(t);
  }, [dirty, chromeDirty, canAutosave]);

  const handlePublishDraft = async () => {
    if (!editingVersion || editingLive) return;
    try {
      // Chrome + page meta ride along — publishing shouldn't silently drop
      // the theme/header edits made in the same session.
      await saveChrome();
      await updatePage.mutateAsync({ id: page.id, title, slug, ...seo });
      if (dirty) await updateVersion.mutateAsync({ id: editingVersion.id, blocks: sections });
      await publishVersion.mutateAsync(editingVersion.id);
      setDirty(false);
      toast.success(`"${editingVersion.name}" is now live`);
    } catch (err) {
      toast.error(explainError(err, 'Failed to publish version'));
    }
  };

  const cancel = () => {
    if (dirty || chromeDirty) setConfirmCancel(true);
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
  const isSystemPage = ['product', 'category', 'cart', 'checkout'].includes(page.page_type);
  const systemAtTop = page.page_type !== 'category';

  const editorCtx = {
    editable: true,
    products,
    categories,
    selectedBlockId: sel?.kind === 'section' ? sel.blockId : null,
    onSelectBlock: (sectionId, blockId) => setSel({ kind: 'section', id: sectionId, blockId }),
    onSelect: (kind) => setSel({ kind }),
    selectedKind: sel?.kind !== 'section' ? sel?.kind : null,
    cartCount: 2,
    // Presence of this callback is what turns on click-to-edit in the
    // renderer, so the public site is unaffected (EPIC 13.1).
    onEditText: editText,
  };

  return (
    <div className="pb-12 px-5">
      {/* ── Sticky header ── */}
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
                  if (
                    (dirty || chromeDirty) &&
                    !window.confirm('You have unsaved changes. Switch pages anyway?')
                  )
                    return;
                  onSwitchPage(id);
                }}
                onNewPage={() => setNewPageOpen(true)}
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

          {/* Undo / redo */}
          <div className="inline-flex p-0.5 rounded-lg border border-slate-200 bg-white">
            <button
              onClick={undo}
              title="Undo (⌘Z)"
              className="px-2.5 h-8 rounded-md text-slate-500 hover:text-slate-900 disabled:opacity-30"
              disabled={!history.current.past.length}
            >
              <I.undo size={13} />
            </button>
            <button
              onClick={redo}
              title="Redo (⇧⌘Z)"
              className="px-2.5 h-8 rounded-md text-slate-500 hover:text-slate-900 disabled:opacity-30"
              disabled={!history.current.future.length}
            >
              <I.redo size={13} />
            </button>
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
            {/* Zoom out — hide both side panels for a full-width, whole-page
                view. Lives in the same box as the device toggles. */}
            <span className="mx-0.5 w-px self-stretch bg-slate-200" />
            <button
              onClick={() => setFocusMode((f) => !f)}
              title={focusMode ? 'Show editing panels' : 'Zoom out — hide panels for a full-page view'}
              className={cn(
                'px-2.5 h-8 rounded-md text-xs font-medium inline-flex items-center gap-1.5',
                focusMode ? 'bg-slate-900 text-white' : 'text-slate-500 hover:text-slate-900',
              )}
            >
              {focusMode ? <I.minimize size={12} /> : <I.maximize size={12} />}
              {focusMode ? 'Exit zoom' : 'Zoom out'}
            </button>
          </div>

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
                  if (id === editingVersionId && liveVersion) setEditingVersionId(liveVersion.id);
                } catch (err) {
                  toast.error(explainError(err, 'Failed to delete version'));
                }
              }}
              onRestore={async (v) => {
                try {
                  const res = await createVersion.mutateAsync({
                    name: `${v.name} (restored)`,
                    from_version_id: v.id,
                  });
                  setEditingVersionId(res?.data?.id);
                  toast.success(`"${v.name}" restored as a working version — publish it to go live`);
                } catch (err) {
                  toast.error(explainError(err, 'Failed to restore version'));
                }
              }}
            />
          ) : null}

          <div className="flex items-center gap-2 ml-auto">
            <SaveStatus
              state={saveState}
              dirty={dirty || chromeDirty}
              autosaving={canAutosave}
              onRetry={() => save({ publish: false, silent: true })}
            />
            {/* Live preview — the published page in a new tab. For the
                store-wide category/product templates the live store resolves
                a real instance to preview on. */}
            {currentWorkspace?.slug && (
              <a
                href={`/store/${currentWorkspace.slug}${pagePathOf(page, slug) === '/' ? '' : pagePathOf(page, slug)}`}
                target="_blank"
                rel="noreferrer"
                title="Open the published page in a new tab"
                className="inline-flex items-center justify-center gap-1.5 h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm font-medium text-slate-500 hover:text-slate-900 hover:border-slate-300"
              >
                <I.external size={13} /> Live preview
              </a>
            )}
            <Button variant="outline" onClick={cancel}>
              Cancel
            </Button>
            <Button
              variant="outline"
              disabled={updatePage.isPending || updateVersion.isPending || updateSettings.isPending}
              onClick={() => save({ publish: false })}
            >
              Save draft
            </Button>
            {editingLive ? (
              <Button
                onClick={() => save({ publish: true })}
                disabled={updatePage.isPending || updateVersion.isPending || updateSettings.isPending}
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

      {/* One DragDropContext over both the Layers list and the canvas, so
          a section can be dragged in either place (EPIC 13.3). */}
      <DragDropContext onDragEnd={onDragEnd}>
        <div
          className={cn(
            'grid grid-cols-1 gap-5 mt-5 items-start',
            focusMode ? '' : 'lg:grid-cols-[260px_1fr_340px]',
          )}
        >
          {/* ── LEFT: layers ── */}
          {!focusMode && (
            <div className="space-y-3 lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto pr-0.5 scrollbar-none">
              <LayersCard
                sections={sections}
                sel={sel}
                onSelect={setSel}
                onAdd={() => setAddAt(sections.length)}
              onBrowseTemplates={() => setTemplatesOpen(true)}
                onMove={moveSection}
                onRemove={removeSection}
                announcementEnabled={!!chrome.announcement?.enabled}
              />
              <PageMetaCard
                page={page}
                title={title}
                slug={slug}
                isPublished={isPublished}
                onTitleChange={(v) => {
                  setTitle(v);
                  setDirty(true);
                }}
                onSlugChange={(v) => {
                  setSlug(v);
                  setDirty(true);
                }}
                onPublishedChange={(v) => {
                  setIsPublished(v);
                  setDirty(true);
                }}
                isSingleton={isSingleton}
              />
              <SeoCard
                seo={seo}
                settings={liveSettings}
                storeHostname={storeHost({ settings, workspace: currentWorkspace })}
                pagePath={pagePathOf(page, slug)}
                onChange={(delta) => {
                  setSeo((cur) => ({ ...cur, ...delta }));
                  setDirty(true);
                }}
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
          )}

          {/* ── MIDDLE: canvas ── */}
          <div
            className={cn(
              'rounded-xl border border-slate-200 overflow-hidden bg-white shadow-sm flex flex-col',
              // In focus mode the canvas grows with the page and the whole
              // window scrolls; otherwise it's a sticky, internally-scrolling
              // pane beside the panels.
              focusMode ? '' : 'lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)]',
            )}
          >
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
            <div
              className={cn(
                'flex-1',
                focusMode ? '' : 'overflow-y-auto',
                viewport === 'desktop' ? 'bg-slate-50' : 'bg-slate-200/70',
              )}
            >
              {/* Tablet/mobile get a visible device bezel so the preview reads
                as a device, not just a narrow page. The frame is h-fit inside
                the scrollport — long pages scroll the whole device. */}
              <div
                className={cn(
                  'mx-auto bg-white transition-all overflow-hidden',
                  viewport === 'tablet' &&
                    'my-6 rounded-[28px] ring-8 ring-slate-900 shadow-2xl w-[744px] max-w-[calc(100%-3rem)] h-fit',
                  viewport === 'mobile' &&
                    'my-6 rounded-[36px] ring-8 ring-slate-900 shadow-2xl w-[390px] max-w-[calc(100%-3rem)] h-fit',
                )}
                style={{ maxWidth: viewport === 'desktop' ? '100%' : undefined }}
              >
                {viewport !== 'desktop' && (
                  <div className="h-7 bg-slate-900 flex items-center justify-center">
                    <span className="w-16 h-1.5 rounded-full bg-slate-700" />
                  </div>
                )}
                <StoreDocument
                  settings={liveSettings}
                  sections={sections}
                  chrome
                  ctx={editorCtx}
                  // System pages show their built-in content INSIDE the page,
                  // exactly where it sits live: detail/cart/checkout above the
                  // merchant sections, the category grid below them.
                  beforeSections={
                    isSystemPage && systemAtTop ? (
                      <SystemSectionPreview pageType={page.page_type} products={products} />
                    ) : null
                  }
                  wrapSections={(children) => (
                    <Droppable droppableId="canvas">
                      {(provided) => (
                        <div ref={provided.innerRef} {...provided.droppableProps}>
                          {children}
                          {provided.placeholder}
                        </div>
                      )}
                    </Droppable>
                  )}
                  renderSection={(section, i, rendered) => (
                    <CanvasShell
                      key={section.id}
                      section={section}
                      index={i}
                      total={sections.length}
                      selected={sel?.kind === 'section' && sel.id === section.id}
                      onSelect={() => setSel({ kind: 'section', id: section.id })}
                      onMove={moveSection}
                      onDuplicate={duplicateSection}
                      onHide={() => updateSection({ ...section, hidden: !section.hidden })}
                      onRemove={removeSection}
                      onInsertAt={setAddAt}
                      onSaveAsSection={() => setSaveSectionFor(section)}
                    >
                      {rendered}
                    </CanvasShell>
                  )}
                  afterSections={
                    <>
                      {sections.length === 0 ? (
                        <div className="py-20 text-center bg-white">
                          <I.layers size={28} className="mx-auto text-slate-300 mb-3" />
                          <p className="text-sm text-slate-500">
                            {isSystemPage
                              ? 'No extra sections yet — visitors see the built-in section.'
                              : 'No sections yet.'}
                          </p>
                          <Button variant="outline" size="sm" className="mt-3" onClick={() => setAddAt(0)}>
                            <I.plus size={12} /> Add a section
                          </Button>
                        </div>
                      ) : (
                        <div className="py-3 flex justify-center">
                          <button
                            type="button"
                            onClick={() => setAddAt(sections.length)}
                            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full border border-dashed border-slate-400/60 bg-white/90 text-xs font-medium text-slate-500 hover:border-slate-900 hover:text-slate-900 transition-colors shadow-sm"
                          >
                            <I.plus size={12} /> Add section
                          </button>
                        </div>
                      )}
                      {isSystemPage && !systemAtTop ? (
                        <SystemSectionPreview pageType={page.page_type} products={products} />
                      ) : null}
                    </>
                  }
                />
              </div>
            </div>
          </div>

          {/* ── RIGHT: inspector ── */}
          {!focusMode && (
            <aside className="lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto pl-0.5 scrollbar-none">
              {selectedSection ? (
                <SectionInspector
                  section={selectedSection}
                  theme={theme}
                  onUpdate={updateSection}
                  onDelete={() => removeSection(selectedSection.id)}
                  onDuplicate={() => duplicateSection(selectedSection.id)}
                  products={products}
                  categories={categories}
                  workspaceId={workspaceId}
                  selectedBlockId={sel?.blockId || null}
                  onSelectBlock={(blockId) => setSel({ kind: 'section', id: selectedSection.id, blockId })}
                  viewport={viewport}
                  onSaveAsSection={() => setSaveSectionFor(selectedSection)}
                />
              ) : sel?.kind === 'theme' ? (
                <ThemeInspector
                  theme={chrome.theme || structuredClone(DEFAULT_THEME)}
                  onChange={(t) => patchChrome('theme', t)}
                />
              ) : sel?.kind === 'announcement' ? (
                <AnnouncementInspector
                  announcement={chrome.announcement}
                  theme={theme}
                  onChange={(a) => patchChrome('announcement', a)}
                />
              ) : sel?.kind === 'header' ? (
                <HeaderInspector
                  header={chrome.storefront_header}
                  onChange={(h) => patchChrome('storefront_header', h)}
                />
              ) : sel?.kind === 'footer' ? (
                <FooterInspector
                  footer={chrome.storefront_footer}
                  theme={theme}
                  onChange={(f) => patchChrome('storefront_footer', f)}
                />
              ) : (
                <div className="rounded-xl border border-slate-200 bg-white p-6 text-center">
                  <I.layers size={20} className="mx-auto text-slate-300 mb-2" />
                  <p className="text-sm text-slate-500">
                    Pick a section on the canvas — or the header, footer, announcement bar or theme from the
                    Layers panel.
                  </p>
                </div>
              )}
            </aside>
          )}
        </div>
      </DragDropContext>

      <AddSectionModal
        open={addAt !== null}
        onClose={() => setAddAt(null)}
        onPick={(type) => insertSection(type, addAt)}
        onPickSaved={insertSavedSection}
        onGenerate={(prompt) => generateSection(prompt, addAt)}
        workspaceId={workspaceId}
        generating={aiGenerating}
      />

      <SaveSectionModal
        section={saveSectionFor}
        workspaceId={workspaceId}
        onClose={() => setSaveSectionFor(null)}
      />

      <TemplateGalleryModal
        open={templatesOpen}
        onClose={() => setTemplatesOpen(false)}
        pageType={page.page_type}
        hasSections={sections.length > 0}
        onApply={(t) => {
          // One setSections call, so applying a template is a single
          // undoable step rather than a cascade the merchant can't reverse.
          setSections(() => normalizeDocument(t.build()));
          setSel(null);
          toast.success(`Applied the ${t.name} layout`);
        }}
      />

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

      <UnsavedChangesGuard
        isDirty={dirty || chromeDirty}
        description="You have unsaved edits on this page. Leaving now will discard them."
      />

      <AiAssistantPanel
        workspaceId={workspaceId}
        pageId={page.id}
        blocks={sections}
        onApply={(newBlocks) => setSections(() => normalizeDocument(newBlocks))}
      />

      <ConfirmModal
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={handleDelete}
        title="Delete page?"
        description="This page and all its sections will be removed. You can re-create it later."
        confirmLabel="Delete"
        tone="red"
      />

      <CreatePageModal
        open={newPageOpen}
        onClose={() => setNewPageOpen(false)}
        workspaceId={workspaceId}
        pages={pages}
        onCreated={(id) => {
          setNewPageOpen(false);
          onSwitchPage?.(id);
        }}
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

/**
 * Save-state pill (EPIC 13.4). Replaces the old static "Unsaved" badge.
 *
 * On the live version there is no autosave, so the pill only reports that
 * there are unsaved edits — claiming "Saved" while a merchant has pending
 * changes on a live page would be a lie in the most expensive place.
 */
function SaveStatus({ state, dirty, autosaving, onRetry }) {
  if (state === 'error') {
    return (
      <button
        type="button"
        onClick={onRetry}
        title="Autosave failed — click to try again"
        className="text-[11px] text-rose-700 bg-rose-50 border border-rose-100 px-2 py-1 rounded-md font-medium flex items-center gap-1 hover:bg-rose-100"
      >
        <I.saveFailed size={11} /> Not saved — retry
      </button>
    );
  }
  if (state === 'saving') {
    return (
      <span className="text-[11px] text-slate-600 bg-slate-100 px-2 py-1 rounded-md font-medium flex items-center gap-1">
        <I.refresh size={11} className="animate-spin" /> Saving…
      </span>
    );
  }
  if (dirty) {
    return (
      <span
        title={autosaving ? 'Saves automatically in a moment' : 'Click Save draft or Publish to keep these'}
        className="text-[11px] text-amber-700 bg-amber-50 px-2 py-1 rounded-md font-medium flex items-center gap-1"
      >
        <span className="w-1.5 h-1.5 rounded-full bg-amber-500" /> Unsaved
      </span>
    );
  }
  if (state === 'saved') {
    return (
      <span className="text-[11px] text-emerald-700 bg-emerald-50 px-2 py-1 rounded-md font-medium flex items-center gap-1">
        <I.saved size={11} /> Saved
      </span>
    );
  }
  return null;
}

// ─── Canvas section shell: hover toolbar + insert-between ───────────
function CanvasShell({
  section,
  index,
  total,
  selected,
  onSelect,
  onMove,
  onDuplicate,
  onHide,
  onRemove,
  onInsertAt,
  onSaveAsSection,
  children,
}) {
  const meta = sectionMeta(section.type);
  // Why a rule hides this from visitors, so a merchant isn't left
  // wondering why a section they can see never appears on the store.
  const hiddenReason = {
    device: 'Hidden on some screen sizes',
    schedule: 'Outside its scheduled dates',
    audience: 'Limited to a specific audience',
  };
  const rule = !section.hidden ? sectionVisibility(section).reason : null;

  return (
    <Draggable draggableId={section.id} index={index}>
      {(draggable, snapshot) => (
        <div
          ref={draggable.innerRef}
          {...draggable.draggableProps}
          className={cn('relative group/canvas', snapshot.isDragging && 'ring-2 ring-slate-900 shadow-2xl')}
        >
          {/* insert-above divider */}
          <button
            type="button"
            onClick={() => onInsertAt(index)}
            className="absolute -top-3 left-1/2 -translate-x-1/2 z-20 opacity-0 group-hover/canvas:opacity-100 transition-opacity w-7 h-7 rounded-full bg-slate-900 text-white shadow-lg flex items-center justify-center hover:scale-110"
            title="Insert section here"
          >
            <I.plus size={13} />
          </button>

          <div
            onClick={(e) => {
              e.stopPropagation();
              onSelect();
            }}
            className={cn(
              'relative cursor-pointer outline-2 outline-offset-[-2px] transition-[outline-color]',
              selected ? 'outline-slate-900' : 'outline-transparent hover:outline-slate-300',
            )}
          >
            {/* toolbar */}
            <div
              className={cn(
                'absolute top-2 right-2 z-20 flex items-center gap-0.5 rounded-lg bg-slate-900 text-white shadow-lg px-1 py-0.5 transition-opacity',
                selected ? 'opacity-100' : 'opacity-0 group-hover/canvas:opacity-100',
              )}
            >
              {/* Drag by the handle, not the body — the section body is
                  click-to-select and now also click-to-edit-text. */}
              <span
                {...draggable.dragHandleProps}
                title="Drag to reorder"
                className="px-1 cursor-grab active:cursor-grabbing text-white/60 hover:text-white"
                onClick={(e) => e.stopPropagation()}
              >
                <I.grip size={12} />
              </span>
              <span className="text-[10px] font-medium px-1 max-w-[120px] truncate">{meta.label}</span>
              <ToolBtn disabled={index === 0} onClick={() => onMove(section.id, -1)} title="Move up">
                <I.chevUp size={12} />
              </ToolBtn>
              <ToolBtn disabled={index === total - 1} onClick={() => onMove(section.id, 1)} title="Move down">
                <I.chevDown size={12} />
              </ToolBtn>
              <ToolBtn onClick={() => onDuplicate(section.id)} title="Duplicate">
                <I.copy size={12} />
              </ToolBtn>
              {onSaveAsSection ? (
                <ToolBtn onClick={onSaveAsSection} title="Save as a reusable section">
                  <I.bookmark size={12} />
                </ToolBtn>
              ) : null}
              <ToolBtn onClick={onHide} title={section.hidden ? 'Show' : 'Hide'}>
                {section.hidden ? <I.eyeOff size={12} /> : <I.eye size={12} />}
              </ToolBtn>
              <ToolBtn onClick={() => onRemove(section.id)} title="Delete">
                <I.trash size={12} />
              </ToolBtn>
            </div>

            {rule ? (
              <span className="absolute top-2 left-2 z-20 text-[10px] font-medium px-2 py-1 rounded-md bg-amber-100 text-amber-900 border border-amber-200 inline-flex items-center gap-1">
                <I.eyeOff size={10} /> {hiddenReason[rule] || 'Hidden by a rule'}
              </span>
            ) : null}

            {children}
          </div>

          {/* insert-below divider on the last section */}
          {index === total - 1 && (
            <button
              type="button"
              onClick={() => onInsertAt(total)}
              className="absolute -bottom-3 left-1/2 -translate-x-1/2 z-20 opacity-0 group-hover/canvas:opacity-100 transition-opacity w-7 h-7 rounded-full bg-slate-900 text-white shadow-lg flex items-center justify-center hover:scale-110"
              title="Add section at the end"
            >
              <I.plus size={13} />
            </button>
          )}
        </div>
      )}
    </Draggable>
  );
}

function ToolBtn({ onClick, disabled, title, children }) {
  return (
    <button
      type="button"
      title={title}
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className="w-6 h-6 rounded inline-flex items-center justify-center hover:bg-white/15 disabled:opacity-30"
    >
      {children}
    </button>
  );
}

// ─── Layers panel ────────────────────────────────────────────────────
function LayersCard({
  sections,
  sel,
  onSelect,
  onAdd,
  onBrowseTemplates,
  onMove,
  onRemove,
  announcementEnabled,
  // System pages (product/cart/checkout) hide the document chrome in the
  // canvas, so offering its inspectors there would edit invisibly.
  showChrome = true,
}) {
  const chromeRow = (kind, icon, label, badge) => {
    const Ic = I[icon] || I.file;
    const isSel = sel?.kind === kind;
    return (
      <button
        type="button"
        onClick={() => onSelect({ kind })}
        className={cn(
          'w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-left transition-colors',
          isSel ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-50',
        )}
      >
        <Ic size={12} className={isSel ? 'text-white/80' : 'text-slate-500'} />
        <span className="text-xs font-medium flex-1 truncate">{label}</span>
        {badge ? (
          <span className={cn('text-[9px] font-mono uppercase', isSel ? 'text-white/60' : 'text-slate-400')}>
            {badge}
          </span>
        ) : null}
      </button>
    );
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
      <div className="flex items-center justify-between px-3 py-2.5 border-b border-slate-100">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 flex-1">Layers</p>
        {onBrowseTemplates ? (
          <button
            onClick={onBrowseTemplates}
            title="Start from a layout"
            className="text-xs text-slate-700 hover:text-slate-900 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md hover:bg-slate-100"
          >
            <I.template size={12} /> Layouts
          </button>
        ) : null}
        <button
          onClick={onAdd}
          className="text-xs text-slate-700 hover:text-slate-900 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md hover:bg-slate-100"
        >
          <I.plus size={12} /> Add
        </button>
      </div>

      {showChrome && (
        <div className="px-1.5 pt-1.5 space-y-0.5">
          {chromeRow('announcement', 'bell', 'Announcement bar', announcementEnabled ? 'on' : 'off')}
          {chromeRow('header', 'layout', 'Header')}
        </div>
      )}

      {/* The DragDropContext lives in PageEditor so this list and the
          canvas are two Droppables in one context — dragging in either
          reorders the same array. */}
      <Droppable droppableId="layers">
        {(provided) => (
          <div
            ref={provided.innerRef}
            {...provided.droppableProps}
            className="py-1.5 px-1.5 space-y-0.5 min-h-[40px] border-y border-slate-100 my-1.5"
          >
            {sections.map((s, i) => {
              const meta = sectionMeta(s.type);
              const Ic = I[meta.icon] || I.file;
              const isSel = sel?.kind === 'section' && sel.id === s.id;
              return (
                <Draggable key={s.id} draggableId={s.id} index={i}>
                  {(draggable, snapshot) => (
                    <div
                      ref={draggable.innerRef}
                      {...draggable.draggableProps}
                      onClick={() => onSelect({ kind: 'section', id: s.id })}
                      className={cn(
                        'group flex items-center gap-2 px-2 py-1.5 rounded-md cursor-pointer transition-colors',
                        isSel ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-50',
                        snapshot.isDragging && 'shadow-lg ring-2 ring-slate-900',
                        s.hidden && 'opacity-50',
                      )}
                    >
                      <span {...draggable.dragHandleProps} className="cursor-grab active:cursor-grabbing">
                        <I.grip size={11} className={isSel ? 'text-white/50' : 'text-slate-300'} />
                      </span>
                      <Ic size={12} className={isSel ? 'text-white/80' : 'text-slate-500'} />
                      <span className="text-xs font-medium flex-1 truncate">{meta.label}</span>
                      {s.hidden && (
                        <I.eyeOff size={10} className={isSel ? 'text-white/60' : 'text-slate-400'} />
                      )}
                      <span className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                        <SmallBtn
                          dark={isSel}
                          disabled={i === 0}
                          onClick={(e) => {
                            e.stopPropagation();
                            onMove(s.id, -1);
                          }}
                        >
                          <I.chevUp size={11} />
                        </SmallBtn>
                        <SmallBtn
                          dark={isSel}
                          disabled={i === sections.length - 1}
                          onClick={(e) => {
                            e.stopPropagation();
                            onMove(s.id, 1);
                          }}
                        >
                          <I.chevDown size={11} />
                        </SmallBtn>
                        <SmallBtn
                          dark={isSel}
                          onClick={(e) => {
                            e.stopPropagation();
                            onRemove(s.id);
                          }}
                        >
                          <I.trash size={11} />
                        </SmallBtn>
                      </span>
                    </div>
                  )}
                </Draggable>
              );
            })}
            {provided.placeholder}
            {sections.length === 0 && (
              <p className="px-3 py-3 text-xs text-slate-400 text-center">No sections. Click Add to start.</p>
            )}
          </div>
        )}
      </Droppable>

      <div className="px-1.5 pb-1.5 space-y-0.5">
        {showChrome && chromeRow('footer', 'list', 'Footer')}
        {chromeRow('theme', 'palette', 'Theme')}
      </div>
    </div>
  );
}

function SmallBtn({ onClick, disabled, dark, children }) {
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

// ─── Add-section modal (grouped) ─────────────────────────────────────
function AddSectionModal({ open, onClose, onPick, onPickSaved, onGenerate, workspaceId, generating }) {
  const [tab, setTab] = useState('new');
  const [prompt, setPrompt] = useState('');
  const savedQ = useSavedSections(workspaceId);
  const deleteSaved = useDeleteSavedSection(workspaceId);
  const saved = savedQ.data || [];

  // Reset to the default tab whenever the picker reopens, so the "+"
  // between two sections always lands somewhere predictable.
  useEffect(() => {
    if (open) {
      setTab('new');
      setPrompt('');
    }
  }, [open]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Add a section"
      description="Sections stack vertically. Pick one — you can reorder and restyle it after."
      size="xl"
      icon={<I.plus size={16} />}
    >
      <div className="flex items-center gap-1 p-0.5 rounded-lg border border-slate-200 bg-slate-50 w-fit mb-4">
        {[
          { id: 'new', label: 'Section types', icon: I.layers },
          { id: 'saved', label: `Saved${saved.length ? ` (${saved.length})` : ''}`, icon: I.bookmark },
          { id: 'ai', label: 'Generate', icon: I.wand },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={cn(
              'h-8 px-3 rounded-md text-xs font-medium inline-flex items-center gap-1.5',
              tab === t.id ? 'bg-white shadow-sm text-slate-900' : 'text-slate-500 hover:text-slate-900',
            )}
          >
            <t.icon size={12} /> {t.label}
          </button>
        ))}
      </div>

      {tab === 'saved' ? (
        <SavedSectionsTab
          saved={saved}
          loading={savedQ.isLoading}
          onPick={onPickSaved}
          onDelete={(id) => deleteSaved.mutate(id)}
        />
      ) : tab === 'ai' ? (
        <GenerateSectionTab
          prompt={prompt}
          setPrompt={setPrompt}
          generating={generating}
          onGenerate={onGenerate}
        />
      ) : (
        <div className="space-y-5">
          {SECTION_GROUPS.map((group) => (
            <div key={group}>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                {group}
              </p>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                {SECTION_REGISTRY.filter((s) => s.group === group).map((s) => {
                  const Ic = I[s.icon] || I.file;
                  return (
                    <button
                      key={s.type}
                      onClick={() => onPick(s.type)}
                      className="text-left p-3 rounded-lg border border-slate-200 hover:border-slate-900 hover:bg-slate-50 transition-colors"
                    >
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-md bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                          <Ic size={14} />
                        </div>
                        <p className="text-sm font-semibold text-slate-900">{s.label}</p>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-1.5 leading-relaxed">{s.desc}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
}

/** The workspace's reusable sections (EPIC 13.11). */
function SavedSectionsTab({ saved, loading, onPick, onDelete }) {
  if (loading) return <p className="py-10 text-center text-sm text-slate-400">Loading…</p>;
  if (!saved.length) {
    return (
      <div className="py-10 text-center">
        <I.bookmark size={24} className="mx-auto text-slate-300 mb-3" />
        <p className="text-sm text-slate-600 font-medium">No saved sections yet</p>
        <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto leading-relaxed">
          Configure a section on any page, then use the bookmark button on its toolbar to save it here for
          reuse.
        </p>
      </div>
    );
  }
  return (
    <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
      {saved.map((s) => {
        const meta = sectionMeta(s.section_type);
        const Ic = I[meta.icon] || I.file;
        return (
          <div
            key={s.id}
            className="group relative text-left p-3 rounded-lg border border-slate-200 hover:border-slate-900 hover:bg-slate-50 transition-colors"
          >
            <button onClick={() => onPick(s.id)} className="w-full text-left">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-md bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                  <Ic size={14} />
                </div>
                <p className="text-sm font-semibold text-slate-900 truncate">{s.name}</p>
              </div>
              <p className="text-[11px] text-slate-500 mt-1.5">{meta.label}</p>
            </button>
            <button
              onClick={() => onDelete(s.id)}
              title="Remove from library"
              className="absolute top-2 right-2 w-6 h-6 rounded-md bg-white border border-slate-200 text-slate-400 hover:text-rose-600 opacity-0 group-hover:opacity-100 inline-flex items-center justify-center"
            >
              <I.trash size={11} />
            </button>
          </div>
        );
      })}
    </div>
  );
}

/** Describe a section and let the server-side LLM build it (EPIC 13.16). */
function GenerateSectionTab({ prompt, setPrompt, generating, onGenerate }) {
  const examples = [
    'a hero for a specialty coffee roaster',
    'three value props: free shipping, easy returns, secure checkout',
    'an FAQ covering shipping, returns and sizing',
  ];
  return (
    <div>
      <Label className="mb-1.5 block text-xs font-medium text-slate-700">Describe the section</Label>
      <Input
        autoFocus
        value={prompt}
        placeholder="e.g. a hero for a coffee roaster"
        onChange={(e) => setPrompt(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && prompt.trim() && !generating) onGenerate(prompt.trim());
        }}
      />
      <div className="flex flex-wrap gap-1.5 mt-2.5">
        {examples.map((x) => (
          <button
            key={x}
            type="button"
            onClick={() => setPrompt(x)}
            className="px-2 h-7 rounded-full border border-slate-200 text-[11px] text-slate-600 hover:border-slate-900 hover:text-slate-900"
          >
            {x}
          </button>
        ))}
      </div>
      <Button
        className="mt-4 w-full"
        disabled={!prompt.trim() || generating}
        onClick={() => onGenerate(prompt.trim())}
      >
        {generating ? (
          <>
            <I.refresh size={13} className="animate-spin" /> Generating…
          </>
        ) : (
          <>
            <I.wand size={13} /> Generate section
          </>
        )}
      </Button>
      <p className="text-[11px] text-slate-400 mt-3 leading-relaxed">
        Generated sections are validated against the same schema the editor saves through — anything invalid
        is rejected rather than inserted.
      </p>
    </div>
  );
}

/**
 * Starter layouts for the current page type (EPIC 13.12). Applying to a
 * page that already has sections replaces them, so that case confirms
 * first — and the replacement is one undoable step.
 */
function TemplateGalleryModal({ open, onClose, pageType, hasSections, onApply }) {
  const [pending, setPending] = useState(null);
  const templates = templatesFor(pageType);

  const choose = (t) => {
    if (hasSections) setPending(t);
    else {
      onApply(t);
      onClose();
    }
  };

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        title="Start from a layout"
        description="Every template is fully editable once applied — sections, copy and styling."
        size="xl"
        icon={<I.template size={16} />}
      >
        {templates.length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-500">
            No starter layouts for this page type yet.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {templates.map((t) => (
              <button
                key={t.id}
                onClick={() => choose(t)}
                className="text-left p-3.5 rounded-lg border border-slate-200 hover:border-slate-900 hover:bg-slate-50 transition-colors"
              >
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-md bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                    <I.template size={14} />
                  </div>
                  <p className="text-sm font-semibold text-slate-900">{t.name}</p>
                </div>
                <p className="text-[11px] text-slate-500 mt-1.5 leading-relaxed">{t.desc}</p>
              </button>
            ))}
          </div>
        )}
      </Modal>

      <ConfirmModal
        open={!!pending}
        onClose={() => setPending(null)}
        onConfirm={() => {
          onApply(pending);
          setPending(null);
          onClose();
        }}
        title="Replace this page?"
        description={`Applying "${pending?.name}" removes the sections already on this page. You can undo with ⌘Z, and nothing goes live until you save.`}
        confirmLabel="Replace sections"
        tone="amber"
      />
    </>
  );
}

/** Name a section and add it to the workspace library (EPIC 13.11). */
function SaveSectionModal({ section, workspaceId, onClose }) {
  const [name, setName] = useState('');
  const saveSection = useSaveSection(workspaceId);
  const meta = section ? sectionMeta(section.type) : null;

  useEffect(() => {
    if (section) setName(section.settings?.heading || meta?.label || '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [section]);

  const submit = async () => {
    try {
      await saveSection.mutateAsync({ name: name.trim(), section });
      toast.success('Saved to your section library');
      onClose();
    } catch (err) {
      toast.error(explainError(err, 'Failed to save section'));
    }
  };

  return (
    <Modal
      open={!!section}
      onClose={onClose}
      title="Save as a reusable section"
      description="Drop this into any page later. Editing a copy on a page won't change the saved original."
      icon={<I.bookmark size={16} />}
    >
      <Label className="mb-1.5 block text-xs font-medium text-slate-700">Name</Label>
      <Input
        autoFocus
        value={name}
        placeholder={meta?.label || 'Section name'}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && name.trim()) submit();
        }}
      />
      <div className="flex justify-end gap-2 mt-5">
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button disabled={!name.trim() || saveSection.isPending} onClick={submit}>
          Save section
        </Button>
      </div>
    </Modal>
  );
}

// ─── Page meta / switcher / versions (carried over) ──────────────────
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

/**
 * Per-page SEO overrides with a live preview (EPIC 13.10).
 *
 * Empty means "use the store default", so the preview shows the resolved
 * value — what a searcher would actually see — rather than a blank field.
 */
function SeoCard({ seo, onChange, settings, storeHostname, pagePath }) {
  const fallbackTitle = settings?.seo_title || settings?.store_name || '';
  const fallbackDesc = settings?.seo_description || settings?.store_tagline || '';
  const title = seo.seo_title || fallbackTitle;
  const description = seo.seo_description || fallbackDesc;
  const image = seo.og_image_url || settings?.og_image_url || '';

  const counter = (value, limit) => {
    if (!value) return null;
    const over = value.length > limit;
    return (
      <span className={cn('text-[10px] font-mono', over ? 'text-amber-600' : 'text-slate-400')}>
        {value.length}/{limit}
      </span>
    );
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="px-3 py-2.5 border-b border-slate-100 flex items-center gap-1.5">
        <I.search size={11} className="text-slate-400" />
        <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 flex-1">SEO</p>
        {seo.seo_title || seo.seo_description || seo.og_image_url ? (
          <button
            type="button"
            onClick={() => onChange({ seo_title: '', seo_description: '', og_image_url: '' })}
            className="text-[10px] font-medium text-slate-500 hover:text-rose-600"
          >
            Reset
          </button>
        ) : null}
      </div>
      <div className="p-3 space-y-3">
        {/* Search result preview — updates as the fields change. */}
        <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-2.5">
          <p className="text-[10px] text-slate-400 truncate">
            {storeHostname}
            {pagePath}
          </p>
          <p className="text-[13px] text-[#1a0dab] leading-snug truncate mt-0.5">
            {title || 'Untitled page'}
          </p>
          <p className="text-[11px] text-slate-600 leading-snug mt-0.5 line-clamp-2">
            {description || 'No description yet — search engines will pick their own snippet.'}
          </p>
          {image ? (
            <img src={image} alt="" className="mt-2 w-full h-16 object-cover rounded border border-slate-200" />
          ) : null}
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <Label className="block text-xs">Meta title</Label>
            {counter(seo.seo_title, 60)}
          </div>
          <Input
            value={seo.seo_title || ''}
            placeholder={fallbackTitle || 'Uses the store default'}
            onChange={(e) => onChange({ seo_title: e.target.value })}
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <Label className="block text-xs">Meta description</Label>
            {counter(seo.seo_description, 160)}
          </div>
          <Textarea
            rows={3}
            value={seo.seo_description || ''}
            placeholder={fallbackDesc || 'Uses the store default'}
            onChange={(e) => onChange({ seo_description: e.target.value })}
          />
        </div>

        <div>
          <Label className="mb-1.5 block text-xs">Social share image</Label>
          <Input
            value={seo.og_image_url || ''}
            placeholder="Uses the store default"
            onChange={(e) => onChange({ og_image_url: e.target.value })}
          />
        </div>

        <p className="text-[11px] text-slate-400 leading-relaxed border-t border-slate-100 pt-2">
          Leave a field blank to inherit the store-wide value from Storefront → Settings.
        </p>
      </div>
    </div>
  );
}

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

function PageSwitcher({ pages, currentId, onPick, onNewPage }) {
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
                      <p className="text-[10px] font-mono text-slate-400 truncate">{pagePathOf(p)}</p>
                    </div>
                    {isCurrent && <I.check size={13} className="text-slate-900" />}
                  </button>
                );
              })}
            </div>
            {onNewPage && (
              <div className="p-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onNewPage();
                  }}
                  className="w-full inline-flex items-center justify-center gap-1.5 h-8 rounded-md bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
                >
                  <I.plus size={12} /> New page
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </>
  );
}

function VersionSwitcher({ versions, currentId, dirty, onPick, onCreate, onDelete, onRestore }) {
  const [open, setOpen] = useState(false);
  const current = versions.find((v) => v.id === currentId) || versions[0];
  const editingLive = current?.status === 'live';
  // Publishing archives the previous live version — keep the most recent
  // ones reachable so "where did my old page go?" has an answer: restore
  // it as a fresh working version.
  const archived = versions.filter((v) => v.status === 'archived').slice(0, 5);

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
            {archived.length > 0 && (
              <div className="border-t border-slate-100 py-1 max-h-44 overflow-y-auto">
                <p className="px-3 pt-1.5 pb-0.5 text-[10px] font-mono uppercase tracking-wider text-slate-400">
                  Previous versions
                </p>
                {archived.map((v) => (
                  <div key={v.id} className="px-3 py-1.5 flex items-center gap-2.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-300 shrink-0" />
                    <span className="flex-1 min-w-0 text-sm text-slate-500 truncate">{v.name}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        onRestore?.(v);
                      }}
                      className="text-[11px] font-semibold text-slate-700 hover:text-slate-900 underline shrink-0"
                    >
                      Restore
                    </button>
                  </div>
                ))}
              </div>
            )}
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

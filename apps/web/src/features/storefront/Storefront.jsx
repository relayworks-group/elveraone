import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { I } from '@/components/ui/icon';
import { Button } from '@/components/ui/button';
import { PageShell } from '@/components/ui/page-shell';
import { cn } from '@/lib/cn';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { queryClient } from '@/lib/query-client';
import {
  useStoreSettings,
  useStorePages,
  useUpdateStoreSettings,
  flattenPages,
} from '@/lib/queries/storefront';
import { PageEditor } from './PageEditor';
import { OverviewTab } from './tabs/OverviewTab';
import { PagesTab } from './tabs/PagesTab';
import { ThemeTab } from './tabs/ThemeTab';
import { SettingsTab } from './tabs/SettingsTab';
import { viewStoreUrl } from './lib/view-store-url';

// 4-tab orchestrator following the Claude Design exactly:
// Overview · Pages · Theme · Settings. Routing into the page editor
// (full-screen child) is preserved across tab changes.
export function Storefront() {
  const { currentWorkspace } = useAuth();
  const workspaceId = currentWorkspace?.id;

  const settingsQ = useStoreSettings(workspaceId);
  const pagesQ = useStorePages(workspaceId);
  const settings = settingsQ.data?.data;
  const pages = flattenPages(pagesQ);
  const updateSettings = useUpdateStoreSettings(workspaceId);

  const [tab, setTab] = useState('overview');
  const [editingId, setEditingId] = useState(null);

  const editingPage = useMemo(() => pages.find((p) => p.id === editingId), [pages, editingId]);

  if (editingPage) {
    return <PageEditor page={editingPage} settings={settings} onClose={() => setEditingId(null)} />;
  }

  const openEditor = (id) => setEditingId(id);

  const tabs = [
    { id: 'overview', label: 'Overview', count: null },
    { id: 'pages', label: 'Pages', count: pages.length },
    { id: 'theme', label: 'Theme', count: null },
    { id: 'settings', label: 'Settings', count: null },
  ];

  const homePage = pages.find((p) => p.page_type === 'home' && p.slug === '');
  const storeUrl = viewStoreUrl({ settings, workspace: currentWorkspace });

  return (
    <PageShell
      title="Storefront"
      subtitle="Your hosted online store. Wired to inventory, books and customer accounts."
      actions={
        <>
          <a
            href={storeUrl || undefined}
            target="_blank"
            rel="noreferrer noopener"
            className={cn(
              'inline-flex items-center justify-center gap-2 h-9 px-3.5 rounded-lg text-sm font-medium border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:border-slate-300 shadow-[0_1px_2px_rgba(0,0,0,.04)]',
              !storeUrl && 'opacity-50 cursor-not-allowed pointer-events-none',
            )}
            title={storeUrl ? `Open ${storeUrl}` : 'No domain configured yet'}
          >
            <I.external size={14} /> View store
          </a>
          <Button
            size="md"
            onClick={async () => {
              if (homePage) openEditor(homePage.id);
              else {
                await createSingleton(workspaceId, 'home', 'Home');
                // After creation the cache is invalidated; we can't immediately
                // resolve the new id here, so we leave the user on the tab list.
              }
            }}
          >
            <I.edit size={14} /> Edit homepage
          </Button>
        </>
      }
    >
      <div className="flex items-center gap-6 border-b border-slate-200">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={cn(
              'relative inline-flex items-center gap-2 pb-3 text-sm font-medium border-b-2 transition-colors -mb-px',
              tab === t.id ? 'border-slate-900 text-slate-900' : 'border-transparent text-slate-500 hover:text-slate-900',
            )}
          >
            {t.label}
            {t.count != null && (
              <span
                className={cn(
                  'text-[10px] font-mono px-1.5 py-0.5 rounded',
                  tab === t.id ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-500',
                )}
              >
                {t.count}
              </span>
            )}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <OverviewTab
          settings={settings}
          pages={pages}
          workspace={currentWorkspace}
          onEditHome={() => homePage && openEditor(homePage.id)}
        />
      )}

      {tab === 'pages' && (
        <PagesTab
          workspaceId={workspaceId}
          pages={pages}
          loading={pagesQ.isLoading}
          onEdit={openEditor}
        />
      )}

      {tab === 'theme' && (
        <ThemeTab
          settings={settings}
          onApply={async (preset) => {
            try {
              await updateSettings.mutateAsync(preset);
              toast.success('Theme applied');
            } catch (err) {
              toast.error(err.message || 'Failed to apply theme');
            }
          }}
          saving={updateSettings.isPending}
        />
      )}

      {tab === 'settings' && settings ? (
        <SettingsTab workspaceId={workspaceId} settings={settings} />
      ) : null}
    </PageShell>
  );
}

// Helper for system-tile / Edit-homepage create flow.
async function createSingleton(workspaceId, pageType, title) {
  try {
    await api('/storefront/pages', {
      method: 'POST',
      headers: { 'X-Workspace-Id': workspaceId },
      body: { page_type: pageType, title, blocks: [], is_published: true },
    });
    queryClient.invalidateQueries({ queryKey: ['storefront-pages', workspaceId] });
    toast.success(`${title} page created`);
  } catch (err) {
    toast.error(err.message || `Failed to create ${title.toLowerCase()} page`);
  }
}

import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { PageShell } from '@/components/ui/page-shell';
import { cn } from '@/lib/cn';
import { useAuth } from '@/lib/auth';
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
    return (
      <PageEditor
        page={editingPage}
        settings={settings}
        pages={pages}
        onSwitchPage={(id) => setEditingId(id)}
        onClose={() => setEditingId(null)}
      />
    );
  }

  const openEditor = (id) => setEditingId(id);

  const tabs = [
    { id: 'overview', label: 'Overview', count: null },
    { id: 'pages', label: 'Pages', count: pages.length },
    { id: 'theme', label: 'Theme', count: null },
    { id: 'settings', label: 'Settings', count: null },
  ];

  const homePage = pages.find((p) => p.page_type === 'home' && p.slug === '');

  return (
    <PageShell
      title="Storefront"
      subtitle="Your hosted online store. Wired to inventory, books and customer accounts."
    >
      <div className="flex items-center gap-6 border-b border-slate-200">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={cn(
              'relative inline-flex items-center gap-2 pb-3 text-sm font-medium border-b-2 transition-colors -mb-px',
              tab === t.id
                ? 'border-slate-900 text-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-900',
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
        <PagesTab workspaceId={workspaceId} pages={pages} loading={pagesQ.isLoading} onEdit={openEditor} />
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

      {tab === 'settings' && settings ? <SettingsTab workspaceId={workspaceId} settings={settings} /> : null}
    </PageShell>
  );
}


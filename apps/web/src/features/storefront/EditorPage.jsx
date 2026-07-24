import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { I } from '@/components/ui/icon';
import { useAuth } from '@/lib/auth';
import { useStoreSettings, useStorePages, flattenPages } from '@/lib/queries/storefront';
import { PageEditor } from './PageEditor';

/**
 * Full-screen page editor route (/storefront/editor/:pageId) — protected
 * but OUTSIDE the AppLayout shell, so there's no sidebar or topbar eating
 * canvas space. The Storefront tab opens it in a new browser tab;
 * closing the editor closes the tab (or falls back to /storefront when
 * the route was opened directly).
 */
export function StorefrontEditorPage() {
  const { pageId } = useParams();
  const [searchParams] = useSearchParams();
  // ?version=<id> opens a specific working version directly — used by
  // "Use theme", which stages starter drafts and sends the merchant
  // straight to them instead of the (possibly empty) live version.
  const initialVersionId = searchParams.get('version') || null;
  const navigate = useNavigate();
  const { currentWorkspace } = useAuth();
  const workspaceId = currentWorkspace?.id;

  const settingsQ = useStoreSettings(workspaceId);
  const pagesQ = useStorePages(workspaceId);
  const settings = settingsQ.data?.data;
  const pages = flattenPages(pagesQ);
  const page = pages.find((p) => p.id === pageId);

  const close = () => {
    // Opened via window.open → close the tab. Direct navigation → the
    // browser ignores close(), so fall back to the Storefront tab.
    window.close();
    setTimeout(() => navigate('/storefront'), 50);
  };

  if (settingsQ.isLoading || pagesQ.isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-slate-400 bg-slate-100">
        <I.loader size={24} className="animate-spin" />
      </div>
    );
  }

  if (!page) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center text-center px-6 bg-slate-100">
        <I.file size={28} className="text-slate-300 mb-3" />
        <h1 className="text-xl font-bold text-slate-900">Page not found</h1>
        <p className="text-sm text-slate-500 mt-1 mb-4">
          This page may have been deleted, or belongs to a different workspace.
        </p>
        <button onClick={close} className="text-sm font-semibold text-slate-900 underline">
          Back to Storefront
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100">
      <PageEditor
        key={page.id}
        page={page}
        settings={settings}
        pages={pages}
        initialVersionId={initialVersionId}
        onSwitchPage={(id) => navigate(`/storefront/editor/${id}`)}
        onClose={close}
      />
    </div>
  );
}

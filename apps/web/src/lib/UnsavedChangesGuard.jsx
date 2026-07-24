import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ConfirmModal } from '@/features/products/ConfirmModal';

/**
 * Drop-in guard for editors with unsaved changes.
 *
 * Covers the two realistic ways a user can lose their edits:
 *   1. SPA navigation — sidebar menu, breadcrumb, any in-app <Link>. We
 *      intercept link clicks at the document level, prevent the default,
 *      and surface a Discard / Stay modal. On confirm we navigate
 *      programmatically to the captured destination.
 *   2. Full page reload or tab close. `beforeunload` triggers the native
 *      browser prompt.
 *
 * Why not `useBlocker`? It requires a data router (`createBrowserRouter`
 * + `<RouterProvider>`), and the app currently uses the classic
 * `<BrowserRouter>` + `<Routes>` setup. Link-click interception is the
 * robust alternative that works with either router.
 *
 * Known gaps (acceptable for v1):
 *   - Browser back/forward button isn't blocked. Popstate fires after the
 *     navigation has already taken effect, so any "block" would visibly
 *     bounce the URL. If the team wants that case, we can migrate to a
 *     data router later.
 *   - Programmatic `navigate()` calls from outside this component aren't
 *     intercepted. In practice they only fire from save/cancel handlers
 *     which clear dirty first.
 *
 * Usage:
 *   <UnsavedChangesGuard isDirty={isDirty && !saving} />
 *
 * Pass `isDirty && !saving` (or similar) so the post-save redirect doesn't
 * trip the guard during its brief residual-dirty window.
 */
export function UnsavedChangesGuard({
  isDirty,
  title = 'Leave without saving?',
  description = 'You have unsaved changes. Leaving now will discard them.',
  confirmLabel = 'Discard & leave',
}) {
  const [pending, setPending] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!isDirty) return undefined;

    const handler = (e) => {
      if (e.defaultPrevented) return;
      // Only plain left-click. Cmd/Ctrl/Shift/middle-click open new tabs —
      // the current editor stays put, so no guard needed.
      if (e.button !== 0) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;

      const anchor = e.target.closest?.('a');
      if (!anchor || !anchor.href) return;
      // `target="_blank"` and friends don't navigate the current tab.
      if (anchor.target && anchor.target !== '_self') return;
      // Explicit opt-out for callers that genuinely want a hard-link.
      if (anchor.hasAttribute('data-skip-unsaved-guard')) return;
      // Download links don't navigate either.
      if (anchor.hasAttribute('download')) return;

      let url;
      try {
        url = new URL(anchor.href);
      } catch {
        return;
      }
      // External links — let the browser handle them (and beforeunload covers it).
      if (url.origin !== window.location.origin) return;

      const samePath = url.pathname === window.location.pathname && url.search === window.location.search;
      if (samePath) return;

      e.preventDefault();
      e.stopPropagation();
      setPending(url.pathname + url.search + url.hash);
    };

    document.addEventListener('click', handler, true);
    return () => document.removeEventListener('click', handler, true);
  }, [isDirty]);

  useEffect(() => {
    if (!isDirty) return undefined;
    const handler = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [isDirty]);

  return (
    <ConfirmModal
      open={!!pending}
      onClose={() => setPending(null)}
      onConfirm={() => {
        const dest = pending;
        setPending(null);
        if (dest) navigate(dest);
      }}
      title={title}
      description={description}
      confirmLabel={confirmLabel}
      tone="amber"
    />
  );
}

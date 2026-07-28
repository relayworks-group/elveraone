import { useEffect } from 'react';

/**
 * Set the document title and social/search meta for the current page
 * (EPIC 13.10 / 14.8).
 *
 * Scope, stated plainly: this app is a client-rendered SPA (vite build, no
 * SSR or prerender), so these tags are written after hydration. Crawlers
 * that execute JavaScript — Google among them — see them; ones that only
 * read the initial HTML do not, and neither do most social-card scrapers,
 * which typically don't run JS. Making OG cards work for those needs
 * server-side rendering or a prerender service, which is Epic 14 work.
 *
 * Tags this hook created are removed on unmount so a page that sets no
 * SEO doesn't inherit the previous page's description.
 */

const MANAGED = 'data-elvera-head';

function upsertMeta(selector, attrs) {
  let el = document.head.querySelector(selector);
  if (!el) {
    el = document.createElement(selector.startsWith('link') ? 'link' : 'meta');
    el.setAttribute(MANAGED, 'true');
    document.head.appendChild(el);
  }
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el;
}

export function useDocumentHead({ title, description, image, canonical, siteName, type = 'website' }) {
  useEffect(() => {
    const previousTitle = document.title;
    if (title) document.title = title;

    const created = [];
    const set = (selector, attrs) => {
      const before = document.head.querySelector(selector);
      const el = upsertMeta(selector, attrs);
      if (!before) created.push(el);
    };

    if (description) {
      set('meta[name="description"]', { name: 'description', content: description });
    }
    if (title) {
      set('meta[property="og:title"]', { property: 'og:title', content: title });
      set('meta[name="twitter:title"]', { name: 'twitter:title', content: title });
    }
    if (description) {
      set('meta[property="og:description"]', { property: 'og:description', content: description });
      set('meta[name="twitter:description"]', { name: 'twitter:description', content: description });
    }
    if (image) {
      set('meta[property="og:image"]', { property: 'og:image', content: image });
      set('meta[name="twitter:image"]', { name: 'twitter:image', content: image });
      set('meta[name="twitter:card"]', { name: 'twitter:card', content: 'summary_large_image' });
    }
    if (siteName) {
      set('meta[property="og:site_name"]', { property: 'og:site_name', content: siteName });
    }
    set('meta[property="og:type"]', { property: 'og:type', content: type });

    if (canonical) {
      set('link[rel="canonical"]', { rel: 'canonical', href: canonical });
      set('meta[property="og:url"]', { property: 'og:url', content: canonical });
    }

    return () => {
      document.title = previousTitle;
      // Only remove what this hook added — never a tag that shipped in
      // index.html or was put there by something else.
      for (const el of created) {
        if (el.getAttribute(MANAGED) === 'true') el.remove();
      }
    };
  }, [title, description, image, canonical, siteName, type]);
}

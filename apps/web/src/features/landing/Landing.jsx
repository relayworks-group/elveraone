import { useEffect } from 'react';
import { Nav, Hero, LogoCloud } from './sections-top';
import { Modules, Features, MetricsStrip, Integrations } from './sections-mid';
import { Pricing, Testimonial, Compare, Security, FAQ, FinalCTA, Footer } from './sections-bottom';

/**
 * Public marketing landing page. Available at /welcome.
 * Renders with its own light-on-slate-50 background, no app shell.
 */
export function Landing() {
  // The marketing site needs the document itself to scroll (so sticky nav
  // works and section anchors smooth-scroll), but index.css locks html/body
  // overflow to keep the app's main scroll container the single source of
  // truth. While Landing is mounted we relax both back to default so the
  // long landing page can scroll naturally, and we swap the page bg to the
  // marketing slate-50.
  useEffect(() => {
    const html = document.documentElement;
    const body = document.body;
    const prev = {
      bg: body.style.background,
      scroll: html.style.scrollBehavior,
      bodyOverflow: body.style.overflow,
      htmlOverflow: html.style.overflow,
      bodyHeight: body.style.height,
      htmlHeight: html.style.height,
    };
    body.style.background = '#f8fafc';
    html.style.scrollBehavior = 'smooth';
    body.style.overflow = 'auto';
    html.style.overflow = 'auto';
    body.style.height = 'auto';
    html.style.height = 'auto';
    return () => {
      body.style.background = prev.bg;
      html.style.scrollBehavior = prev.scroll;
      body.style.overflow = prev.bodyOverflow;
      html.style.overflow = prev.htmlOverflow;
      body.style.height = prev.bodyHeight;
      html.style.height = prev.htmlHeight;
    };
  }, []);

  return (
    <div className="text-slate-900">
      <Nav />
      <main>
        <Hero />
        <LogoCloud />
        <Modules />
        <Features />
        <MetricsStrip />
        <Pricing />
        <Testimonial />
        <Integrations />
        <Compare />
        <Security />
        <FAQ />
        <FinalCTA />
      </main>
      <Footer />
    </div>
  );
}

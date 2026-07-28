import { useEffect } from 'react';
import { normalizeDocument } from '@elvera/shared';
import { ensureGoogleFont } from '@/lib/fonts';
import { ThemeProvider, resolveTheme, stack } from './theme';
import { AnnouncementBar, StoreHeader, StoreFooter } from './chrome';
import { Section } from './sections';
import './storefront.css';

/**
 * Full storefront document: announcement → header → sections → footer,
 * themed from store_settings. The editor canvas renders the same tree
 * with `renderSection` overridden to wrap each section in its editing
 * shell (toolbar, insert-between, selection outline).
 */
export function StoreDocument({
  settings,
  sections,
  chrome = true,
  ctx,
  renderSection,
  // Wraps the rendered section list. The editor uses this to make the
  // canvas a drag-and-drop Droppable without the renderer knowing
  // anything about drag-and-drop (EPIC 13.3).
  wrapSections,
  // Slots rendered INSIDE the page (between header and footer): the editor
  // uses `beforeSections` for the built-in system-section mock (product
  // detail, cart, …) and `afterSections` for its Add-section affordance.
  beforeSections = null,
  afterSections = null,
}) {
  const theme = resolveTheme(settings);
  useEffect(() => {
    ensureGoogleFont(theme.headingFont);
    ensureGoogleFont(theme.bodyFont);
  }, [theme.headingFont, theme.bodyFont]);

  const doc = normalizeDocument(sections);
  const body = doc.map((section, i) =>
    renderSection ? (
      renderSection(section, i, <Section key={section.id} section={section} ctx={ctx} />)
    ) : (
      <Section key={section.id} section={section} ctx={ctx} />
    ),
  );
  return (
    <ThemeProvider value={theme}>
      {/* sf-doc-editing suppresses the container-query rules that hide
          sections by device or schedule — on the canvas a rule-hidden
          section must stay selectable, or it becomes uneditable. */}
      <div
        className={ctx?.editable ? 'sf-doc sf-doc-editing' : 'sf-doc'}
        style={{ fontFamily: stack(theme.bodyFont) }}
      >
        {chrome ? <AnnouncementBar announcement={settings?.announcement} ctx={ctx} /> : null}
        {chrome ? <StoreHeader settings={settings} header={settings?.storefront_header} ctx={ctx} /> : null}
        {beforeSections}
        {wrapSections ? wrapSections(body) : body}
        {afterSections}
        {chrome ? <StoreFooter settings={settings} footer={settings?.storefront_footer} ctx={ctx} /> : null}
      </div>
    </ThemeProvider>
  );
}

import { Fragment } from 'react';
import { cn } from '@/lib/cn';
import { useTheme, stack } from './theme';

/**
 * Renderer for the portable rich-text format (EPIC 13.6).
 *
 * Every node is mapped to a React element by an explicit switch — there is
 * no dangerouslySetInnerHTML and no HTML string anywhere in this path, so
 * stored content cannot become executable markup no matter what got into
 * the database. The schema in @elvera/shared/rich-text is the first line
 * of defence; this switch is the second, since an unrecognised node type
 * renders as nothing rather than falling through to raw output.
 *
 * Formatting inherits the active theme (heading font, scheme colours) so
 * rich text stays themeable rather than freezing colours into content.
 */

// Marks wrap text innermost-first, so the order here is cosmetic only.
function applyMarks(text, marks, scheme, key) {
  if (!Array.isArray(marks) || marks.length === 0) return <Fragment key={key}>{text}</Fragment>;

  let node = text;
  let link = null;
  for (const mark of marks) {
    switch (mark?.type) {
      case 'bold':
        node = <strong className="font-semibold">{node}</strong>;
        break;
      case 'italic':
        node = <em className="italic">{node}</em>;
        break;
      case 'underline':
        node = <u>{node}</u>;
        break;
      case 'strike':
        node = <s>{node}</s>;
        break;
      case 'code':
        node = (
          <code
            className="px-1 py-0.5 rounded text-[0.9em]"
            style={{ background: `${scheme?.text || '#000'}12`, fontFamily: 'ui-monospace, monospace' }}
          >
            {node}
          </code>
        );
        break;
      case 'link':
        link = mark.attrs?.href || null;
        break;
      default:
        break;
    }
  }

  if (link) {
    // rel is emitted here rather than trusted from stored content — an
    // external link must never be able to opt out of noopener.
    const external = /^https?:\/\//i.test(link);
    node = (
      <a
        href={link}
        target={external ? '_blank' : undefined}
        rel={external ? 'noopener noreferrer' : undefined}
        className="underline underline-offset-2 hover:opacity-70"
      >
        {node}
      </a>
    );
  }

  return <Fragment key={key}>{node}</Fragment>;
}

function renderNodes(nodes, scheme, theme, keyPrefix = 'n') {
  if (!Array.isArray(nodes)) return null;
  return nodes.map((node, i) => {
    const key = `${keyPrefix}-${i}`;
    if (!node || typeof node !== 'object') return null;

    switch (node.type) {
      case 'text':
        return applyMarks(node.text || '', node.marks, scheme, key);
      case 'hardBreak':
        return <br key={key} />;
      case 'paragraph':
        return (
          <p key={key} className="leading-relaxed [&:not(:last-child)]:mb-4">
            {renderNodes(node.content, scheme, theme, key)}
          </p>
        );
      case 'heading': {
        const level = Math.min(Math.max(2, Number(node.attrs?.level) || 2), 4);
        const Tag = `h${level}`;
        const sizes = { 2: 'text-2xl', 3: 'text-xl', 4: 'text-lg' };
        return (
          <Tag
            key={key}
            className={cn(sizes[level], 'font-bold tracking-tight [&:not(:first-child)]:mt-6 mb-3')}
            style={{ fontFamily: stack(theme.headingFont) }}
          >
            {renderNodes(node.content, scheme, theme, key)}
          </Tag>
        );
      }
      case 'bulletList':
        return (
          <ul key={key} className="list-disc pl-5 mb-4 space-y-1">
            {renderNodes(node.content, scheme, theme, key)}
          </ul>
        );
      case 'orderedList':
        return (
          <ol
            key={key}
            className="list-decimal pl-5 mb-4 space-y-1"
            start={node.attrs?.start ?? undefined}
          >
            {renderNodes(node.content, scheme, theme, key)}
          </ol>
        );
      case 'listItem':
        return (
          <li key={key} className="leading-relaxed">
            {/* A list item wraps its copy in a paragraph; unwrap the margin
                so single-line items don't sit in a tall row. */}
            <div className="[&>p]:mb-0">{renderNodes(node.content, scheme, theme, key)}</div>
          </li>
        );
      case 'blockquote':
        return (
          <blockquote
            key={key}
            className="pl-4 mb-4 italic"
            style={{ borderLeft: `3px solid ${scheme?.text || '#000'}22` }}
          >
            {renderNodes(node.content, scheme, theme, key)}
          </blockquote>
        );
      default:
        // Not in the vocabulary — render nothing rather than guess.
        return null;
    }
  });
}

export function RichText({ doc, scheme, className, style }) {
  const theme = useTheme();
  if (!doc || doc.type !== 'doc' || !Array.isArray(doc.content) || doc.content.length === 0) return null;
  return (
    <div className={className} style={style}>
      {renderNodes(doc.content, scheme, theme)}
    </div>
  );
}

import { useEffect, useRef } from 'react';
import { cn } from '@/lib/cn';

/**
 * Click-to-edit text directly on the canvas (EPIC 13.1).
 *
 * The hard constraint is the caret: a controlled contentEditable that
 * re-renders on every keystroke resets the DOM selection and the cursor
 * jumps to the start. So this element is deliberately UNCONTROLLED —
 * React writes the text in only when the node is not focused, and the
 * value flows back out on commit. `suppressContentEditableWarning` is
 * therefore intentional, not a papered-over bug.
 *
 * Commit on blur or Enter; Escape reverts to the value we started with.
 * Paste is forced to plain text so canvas editing cannot smuggle markup
 * into a field the schema expects to be a plain string.
 *
 * Rendered as a plain span when not editable, so the public site pays
 * nothing for any of this.
 */
export function Editable({ value, onCommit, editable, multiline = false, as: Tag = 'span', ...rest }) {
  const ref = useRef(null);
  const startedWith = useRef(value);

  // Push external changes in (inspector edits, undo) — but never while the
  // merchant is typing here, or we would fight their caret.
  useEffect(() => {
    const el = ref.current;
    if (!el || document.activeElement === el) return;
    if (el.innerText !== (value ?? '')) el.innerText = value ?? '';
  }, [value]);

  if (!editable) return <Tag {...rest}>{value}</Tag>;

  const commit = () => {
    const next = ref.current?.innerText ?? '';
    if (next !== startedWith.current) onCommit?.(next);
  };

  return (
    <Tag
      {...rest}
      ref={ref}
      contentEditable
      suppressContentEditableWarning
      spellCheck={false}
      className={cn(
        'outline-none focus:ring-2 focus:ring-sky-400/70 focus:ring-offset-2 rounded-sm cursor-text',
        rest.className,
      )}
      onFocus={() => {
        startedWith.current = ref.current?.innerText ?? '';
      }}
      onBlur={commit}
      onKeyDown={(e) => {
        // Keep keystrokes away from the editor's global shortcuts —
        // Cmd+Z inside a text field must undo typing, not the page.
        e.stopPropagation();
        if (e.key === 'Escape') {
          e.preventDefault();
          if (ref.current) ref.current.innerText = startedWith.current ?? '';
          ref.current?.blur();
          return;
        }
        if (e.key === 'Enter' && !multiline) {
          e.preventDefault();
          ref.current?.blur(); // blur commits
        }
      }}
      onPaste={(e) => {
        e.preventDefault();
        const text = e.clipboardData?.getData('text/plain') ?? '';
        document.execCommand('insertText', false, multiline ? text : text.replace(/\s*\n\s*/g, ' '));
      }}
      // Selecting the block in the inspector shouldn't also count as
      // clicking through to the section behind it.
      onClick={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      data-editable="true"
    />
  );
}

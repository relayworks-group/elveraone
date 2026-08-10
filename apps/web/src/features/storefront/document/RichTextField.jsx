import { useEffect, useMemo, useRef } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { RichTextDocSchema, plainToRichDoc, richTextToPlain, isRichDocEmpty } from '@elvera/shared';
import { I } from '@/components/ui/icon';
import { cn } from '@/lib/cn';

/**
 * Rich-text editor for `text` inner blocks (EPIC 13.6).
 *
 * The editor is configured to produce ONLY what RichTextDocSchema allows —
 * code blocks and horizontal rules are switched off, headings are capped
 * at h2–h4 — so a merchant cannot author something the API will reject on
 * save. The schema is still the authority; this just stops the editor
 * offering dead ends.
 *
 * onChange receives { doc, text }: `doc` is the source of truth, `text`
 * the plain mirror the block keeps for AI prompts, SEO and search.
 */

const LINK_PROTOCOLS = ['http', 'https', 'mailto', 'tel'];

function ToolbarButton({ active, disabled, onClick, title, children }) {
  return (
    <button
      type="button"
      title={title}
      disabled={disabled}
      // Mousedown, not click: the editor must not lose its selection
      // before the command runs.
      onMouseDown={(e) => {
        e.preventDefault();
        onClick();
      }}
      className={cn(
        'w-7 h-7 rounded-md inline-flex items-center justify-center text-slate-600 disabled:opacity-30',
        active ? 'bg-slate-900 text-white' : 'hover:bg-slate-100',
      )}
    >
      {children}
    </button>
  );
}

export function RichTextField({ value, plain, onChange, placeholder }) {
  // Seed once from the doc if there is one, otherwise upgrade the existing
  // plain string so turning on formatting never loses the merchant's copy.
  const initial = useMemo(
    () => (value && !isRichDocEmpty(value) ? value : plainToRichDoc(plain || '')),
    // Only on mount — TipTap owns the content from then on, and resetting
    // it on every keystroke would fight the cursor.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        // Not in RichTextDocSchema — offering them would let a merchant
        // author content that fails validation on save.
        codeBlock: false,
        horizontalRule: false,
        heading: { levels: [2, 3, 4] },
        link: {
          openOnClick: false,
          autolink: true,
          protocols: LINK_PROTOCOLS,
          // Belt and braces with the schema's href regex.
          isAllowedUri: (url, { protocol }) =>
            LINK_PROTOCOLS.includes((protocol || '').replace(':', '')) ||
            url.startsWith('/') ||
            url.startsWith('#'),
          HTMLAttributes: { class: null, rel: 'noopener noreferrer', target: '_blank' },
        },
      }),
    ],
    content: initial,
    editorProps: {
      attributes: {
        class: 'prose-sf outline-none min-h-[80px] px-2.5 py-2 text-sm',
        ...(placeholder ? { 'data-placeholder': placeholder } : {}),
      },
    },
    onUpdate({ editor: ed }) {
      const doc = ed.getJSON();
      // Validate on the way out so a malformed doc is caught while the
      // merchant is still looking at it, rather than at save time. If it
      // somehow fails, fall back to the plain mirror — never persist a
      // doc the API would reject.
      const parsed = RichTextDocSchema.safeParse(doc);
      const text = richTextToPlain(doc);
      onChangeRef.current?.(parsed.success ? { doc: parsed.data, text } : { doc: null, text });
    },
  });

  useEffect(() => () => editor?.destroy(), [editor]);

  if (!editor) return null;

  const setLink = () => {
    const previous = editor.getAttributes('link').href || '';
    const url = window.prompt('Link URL (https://…, mailto:…, or /page)', previous);
    if (url === null) return; // cancelled
    if (url === '') {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
      return;
    }
    editor.chain().focus().extendMarkRange('link').setLink({ href: url }).run();
  };

  const is = (name, attrs) => editor.isActive(name, attrs);

  return (
    <div className="rounded-lg border border-slate-200 bg-white overflow-hidden focus-within:border-slate-400">
      <div className="flex items-center gap-0.5 px-1.5 py-1 border-b border-slate-100 bg-slate-50/70 flex-wrap">
        <ToolbarButton title="Bold" active={is('bold')} onClick={() => editor.chain().focus().toggleBold().run()}>
          <I.bold size={13} />
        </ToolbarButton>
        <ToolbarButton
          title="Italic"
          active={is('italic')}
          onClick={() => editor.chain().focus().toggleItalic().run()}
        >
          <I.italic size={13} />
        </ToolbarButton>
        <ToolbarButton
          title="Underline"
          active={is('underline')}
          onClick={() => editor.chain().focus().toggleUnderline().run()}
        >
          <I.underline size={13} />
        </ToolbarButton>
        <ToolbarButton
          title="Strikethrough"
          active={is('strike')}
          onClick={() => editor.chain().focus().toggleStrike().run()}
        >
          <I.strike size={13} />
        </ToolbarButton>

        <span className="mx-1 w-px self-stretch bg-slate-200" />

        {[2, 3].map((level) => (
          <ToolbarButton
            key={level}
            title={`Heading ${level}`}
            active={is('heading', { level })}
            onClick={() => editor.chain().focus().toggleHeading({ level }).run()}
          >
            <span className="text-[11px] font-bold">H{level}</span>
          </ToolbarButton>
        ))}

        <span className="mx-1 w-px self-stretch bg-slate-200" />

        <ToolbarButton
          title="Bulleted list"
          active={is('bulletList')}
          onClick={() => editor.chain().focus().toggleBulletList().run()}
        >
          <I.list size={13} />
        </ToolbarButton>
        <ToolbarButton
          title="Numbered list"
          active={is('orderedList')}
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
        >
          <I.listOrdered size={13} />
        </ToolbarButton>
        <ToolbarButton
          title="Quote"
          active={is('blockquote')}
          onClick={() => editor.chain().focus().toggleBlockquote().run()}
        >
          <I.quote size={13} />
        </ToolbarButton>

        <span className="mx-1 w-px self-stretch bg-slate-200" />

        <ToolbarButton title="Link" active={is('link')} onClick={setLink}>
          <I.link size={13} />
        </ToolbarButton>
        <ToolbarButton
          title="Clear formatting"
          onClick={() => editor.chain().focus().unsetAllMarks().clearNodes().run()}
        >
          <I.eraser size={13} />
        </ToolbarButton>
      </div>
      <EditorContent editor={editor} />
    </div>
  );
}

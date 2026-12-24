'use client';

import { EditorContent, useEditor, useEditorState } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import {
  Bold,
  Heading2,
  Heading3,
  Italic,
  Link2,
  List,
  ListOrdered,
  Redo2,
  Undo2,
  Unlink,
} from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { controlClasses } from '@/components/ui/field';
import { cn } from '@/lib/utils';

// Only what the shop's renderer draws (src/components/product/detail/RichText.tsx): paragraphs, two heading
// sizes, lists, bold, italic and links. Everything else is switched off, so pasted content cannot add more.

const extensions = [
  StarterKit.configure({
    heading: { levels: [2, 3] },
    blockquote: false,
    code: false,
    codeBlock: false,
    horizontalRule: false,
    strike: false,
    underline: false,
    link: {
      openOnClick: false,
      autolink: true,
      protocols: ['http', 'https'],
      HTMLAttributes: { rel: 'noopener nofollow' },
    },
  }),
];

type Props = {
  id: string;
  value: unknown;
  onChange: (doc: unknown) => void;
  labelledBy: string;
  describedBy?: string;
};

export default function RichTextEditor({ id, value, onChange, labelledBy, describedBy }: Props) {
  const editor = useEditor({
    extensions,
    content: (value as object | null) ?? '',
    // Loaded with ssr: false, so the editor can be made in the first render. Waiting for an effect left it
    // blank under React 19.3: the editor existed but the component never drew it.
    immediatelyRender: true,
    editorProps: {
      attributes: {
        id,
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-labelledby': labelledBy,
        ...(describedBy ? { 'aria-describedby': describedBy } : {}),
        class:
          'min-h-48 px-4 py-3 type-body outline-none [&_h2]:type-h4 [&_h2]:mt-3 [&_h3]:font-display [&_h3]:font-bold [&_h3]:mt-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:my-2 [&_ul]:list-disc [&_ul]:pl-5 [&_a]:text-accent-ink [&_a]:underline',
      },
    },
    onUpdate: ({ editor: current }) => onChange(current.isEmpty ? null : current.getJSON()),
  });
  const state = useEditorState({
    editor,
    selector: ({ editor: current }) =>
      current
        ? {
            bold: current.isActive('bold'),
            italic: current.isActive('italic'),
            h2: current.isActive('heading', { level: 2 }),
            h3: current.isActive('heading', { level: 3 }),
            bullet: current.isActive('bulletList'),
            ordered: current.isActive('orderedList'),
            link: current.isActive('link'),
            undo: current.can().undo(),
            redo: current.can().redo(),
          }
        : null,
  });
  const [linking, setLinking] = useState<string | null>(null);

  if (!editor || !state) return <div className={cn(controlClasses, 'min-h-60')} aria-hidden />;

  const tool = (label: string, active: boolean, run: () => void, Icon: typeof Bold, disabled = false) => (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      onClick={run}
      className={cn(active && 'bg-neon/15 text-accent-ink')}
    >
      <Icon aria-hidden />
    </Button>
  );

  const saveLink = () => {
    const href = (linking ?? '').trim();
    if (!href) editor.chain().focus().extendMarkRange('link').unsetLink().run();
    else if (/^https?:\/\//i.test(href) || href.startsWith('/'))
      editor.chain().focus().extendMarkRange('link').setLink({ href }).run();
    setLinking(null);
  };

  return (
    <div
      className={cn(
        controlClasses,
        'overflow-hidden p-0 focus-within:border-accent-ink focus-within:shadow-glow-sm',
      )}
    >
      <div
        role="toolbar"
        aria-label="Text style"
        className="flex flex-wrap items-center gap-1 border-b border-line bg-raised p-1"
      >
        {tool('Bold', state.bold, () => editor.chain().focus().toggleBold().run(), Bold)}
        {tool('Italic', state.italic, () => editor.chain().focus().toggleItalic().run(), Italic)}
        <span aria-hidden className="mx-1 h-5 w-px bg-line-strong" />
        {tool('Heading', state.h2, () => editor.chain().focus().toggleHeading({ level: 2 }).run(), Heading2)}
        {tool(
          'Small heading',
          state.h3,
          () => editor.chain().focus().toggleHeading({ level: 3 }).run(),
          Heading3,
        )}
        {tool('Bulleted list', state.bullet, () => editor.chain().focus().toggleBulletList().run(), List)}
        {tool(
          'Numbered list',
          state.ordered,
          () => editor.chain().focus().toggleOrderedList().run(),
          ListOrdered,
        )}
        <span aria-hidden className="mx-1 h-5 w-px bg-line-strong" />
        {tool(
          'Add a link',
          state.link,
          () => setLinking(editor.getAttributes('link').href ?? 'https://'),
          Link2,
        )}
        {state.link &&
          tool(
            'Remove the link',
            false,
            () => editor.chain().focus().extendMarkRange('link').unsetLink().run(),
            Unlink,
          )}
        <span aria-hidden className="mx-1 h-5 w-px bg-line-strong" />
        {tool('Undo', false, () => editor.chain().focus().undo().run(), Undo2, !state.undo)}
        {tool('Redo', false, () => editor.chain().focus().redo().run(), Redo2, !state.redo)}
      </div>
      {linking !== null && (
        <div className="flex flex-wrap items-center gap-2 border-b border-line bg-raised p-2">
          <label htmlFor={`${id}-link`} className="type-small">
            Link address
          </label>
          <input
            id={`${id}-link`}
            autoFocus
            value={linking}
            onChange={(event) => setLinking(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                saveLink();
              }
              if (event.key === 'Escape') setLinking(null);
            }}
            placeholder="https:// or /shop/…"
            className={cn(controlClasses, 'h-9 min-w-0 flex-1 px-3 type-small')}
          />
          <Button size="sm" onClick={saveLink}>
            Apply
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setLinking(null)}>
            Cancel
          </Button>
        </div>
      )}
      <EditorContent editor={editor} />
    </div>
  );
}

// The product description editor and the shop's renderer agree on this list. Anything else, such as pasted
// tables or images, is dropped when the description is saved.

type Mark = { type: string; attrs?: Record<string, unknown> };
export type RichNode = {
  type: string;
  text?: string;
  marks?: Mark[];
  attrs?: Record<string, unknown>;
  content?: RichNode[];
};

const NODES = new Set([
  'doc',
  'paragraph',
  'heading',
  'bulletList',
  'orderedList',
  'listItem',
  'hardBreak',
  'text',
]);
const MARKS = new Set(['bold', 'italic', 'link']);
const MAX_TEXT = 20_000;

const safeHref = (href: unknown) =>
  typeof href === 'string' && (/^https?:\/\/[^\s]+$/i.test(href) || /^\/[^\s/]/.test(href))
    ? href.slice(0, 500)
    : null;

function clean(node: unknown, budget: { left: number }): RichNode | null {
  if (typeof node !== 'object' || node === null) return null;
  const { type, text, marks, attrs, content } = node as RichNode;
  if (typeof type !== 'string' || !NODES.has(type)) return null;
  if (type === 'text') {
    if (typeof text !== 'string' || !text) return null;
    const kept = text.slice(0, Math.max(0, budget.left));
    budget.left -= kept.length;
    if (!kept) return null;
    const keptMarks = (Array.isArray(marks) ? marks : []).flatMap((mark): Mark[] => {
      if (!mark || !MARKS.has(mark.type)) return [];
      if (mark.type !== 'link') return [{ type: mark.type }];
      const href = safeHref(mark.attrs?.href);
      return href ? [{ type: 'link', attrs: { href } }] : [];
    });
    return keptMarks.length ? { type, text: kept, marks: keptMarks } : { type, text: kept };
  }
  const out: RichNode = { type };
  if (type === 'heading') out.attrs = { level: attrs?.level === 3 ? 3 : 2 };
  if (type === 'orderedList' && typeof attrs?.start === 'number' && attrs.start > 1)
    out.attrs = { start: Math.floor(attrs.start) };
  if (Array.isArray(content)) {
    const children = content
      .map((child) => clean(child, budget))
      .filter((child): child is RichNode => child !== null);
    if (children.length) out.content = children;
  }
  return out;
}

const hasText = (node: RichNode): boolean => Boolean(node.text?.trim()) || (node.content ?? []).some(hasText);

/** A description safe to save, or null when it is empty. */
export function cleanRichText(doc: unknown): RichNode | null {
  const cleaned = clean(doc, { left: MAX_TEXT });
  return cleaned?.type === 'doc' && hasText(cleaned) ? cleaned : null;
}

/** Plain text, for search previews and the activity log. */
export const richTextPlain = (node: RichNode | null | undefined): string =>
  !node ? '' : (node.text ?? (node.content ?? []).map(richTextPlain).join(node.type === 'doc' ? '\n' : ' '));

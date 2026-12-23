import Link from 'next/link';
import type { ReactNode } from 'react';

// Renders the description saved by the admin's rich text editor (Tiptap JSON) without
// shipping the editor. Unknown node types are skipped, so nothing unsafe reaches the page.

type Mark = { type: string; attrs?: { href?: string } };
type Node = { type: string; text?: string; marks?: Mark[]; attrs?: { level?: number }; content?: Node[] };

const isNode = (value: unknown): value is Node =>
  typeof value === 'object' && value !== null && typeof (value as Node).type === 'string';

const safeHref = (href: string | undefined) =>
  href && (/^https?:\/\//i.test(href) || href.startsWith('/')) ? href : null;

function renderText(node: Node, key: number): ReactNode {
  let out: ReactNode = node.text ?? '';
  for (const mark of node.marks ?? []) {
    if (mark.type === 'bold') out = <strong>{out}</strong>;
    else if (mark.type === 'italic') out = <em>{out}</em>;
    else if (mark.type === 'link') {
      const href = safeHref(mark.attrs?.href);
      if (href)
        out = href.startsWith('/') ? (
          <Link href={href} className="text-accent-ink underline">
            {out}
          </Link>
        ) : (
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="text-accent-ink underline"
          >
            {out}
          </a>
        );
    }
  }
  return <span key={key}>{out}</span>;
}

function renderNodes(nodes: Node[] | undefined): ReactNode[] {
  return (nodes ?? []).filter(isNode).map((node, key) => {
    switch (node.type) {
      case 'text':
        return renderText(node, key);
      case 'paragraph':
        return <p key={key}>{renderNodes(node.content)}</p>;
      case 'heading':
        // The description sits under an h2, so every heading in it is an h3: levels never skip.
        return (
          <h3 key={key} className={node.attrs?.level === 2 ? 'type-h4' : 'font-display font-bold'}>
            {renderNodes(node.content)}
          </h3>
        );
      case 'bulletList':
        return (
          <ul key={key} className="grid list-disc gap-1 pl-5 marker:text-accent-ink">
            {renderNodes(node.content)}
          </ul>
        );
      case 'orderedList':
        return (
          <ol key={key} className="grid list-decimal gap-1 pl-5">
            {renderNodes(node.content)}
          </ol>
        );
      case 'listItem':
        return <li key={key}>{renderNodes(node.content)}</li>;
      case 'hardBreak':
        return <br key={key} />;
      default:
        return null;
    }
  });
}

export function RichText({ doc, className }: { doc: unknown; className?: string }) {
  if (!isNode(doc) || !doc.content?.length) return null;
  return (
    <div className={className ?? 'grid max-w-3xl gap-4 text-muted type-body [&_strong]:text-fg'}>
      {renderNodes(doc.content)}
    </div>
  );
}

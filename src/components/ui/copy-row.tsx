'use client';

import { Check, Copy } from 'lucide-react';
import { useState } from 'react';

/** A value people need to copy exactly, such as a part number or an account number. */
export function CopyRow({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex items-center justify-between gap-2 rounded-control border border-line bg-surface py-1 pr-1 pl-3">
      <div className="min-w-0">
        <p className="type-mono-label text-muted">{label}</p>
        <p className="font-mono break-words text-fg">{value}</p>
      </div>
      <button
        type="button"
        onClick={async () => {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          setTimeout(() => setCopied(false), 1600);
        }}
        aria-label={copied ? `${label} copied` : `Copy ${label}`}
        className="grid size-11 shrink-0 place-items-center rounded-control text-muted transition-colors hover:text-accent-ink"
      >
        {copied ? (
          <Check className="size-4 text-accent-ink" aria-hidden />
        ) : (
          <Copy className="size-4" aria-hidden />
        )}
      </button>
    </div>
  );
}

'use client';

import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { type ReactNode, useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import type { ActionResult } from '@/lib/action-result';
import { toast } from '@/lib/toast';

type Props<T extends { id: string }> = {
  items: T[];
  /** What the row shows when it is not being edited. */
  summary: (item: T) => ReactNode;
  /** The form for an item, or for a new one when `item` is null. */
  form: (item: T | null, close: () => void) => ReactNode;
  addLabel: string;
  empty?: string;
  remove?: { action: (id: string) => Promise<ActionResult>; confirm: (item: T) => string; done: string };
  /** Names the item in button labels for screen readers. */
  name: (item: T) => string;
};

/** A list of small records, each edited in place, with an add button under it. */
export function InlineList<T extends { id: string }>({
  items,
  summary,
  form,
  addLabel,
  empty,
  remove,
  name,
}: Props<T>) {
  const router = useRouter();
  const [editing, setEditing] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const close = () => setEditing(null);

  return (
    <div className="grid gap-3">
      {items.length > 0 ? (
        <ul className="grid gap-2">
          {items.map((item) =>
            editing === item.id ? (
              <li key={item.id} className="rounded-control border border-line-strong p-3 sm:p-4">
                {form(item, close)}
              </li>
            ) : (
              <li
                key={item.id}
                className="flex items-start justify-between gap-3 rounded-control border border-line px-3 py-2"
              >
                <div className="min-w-0 type-small">{summary(item)}</div>
                <span className="flex shrink-0 gap-1">
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    aria-label={`Edit ${name(item)}`}
                    onClick={() => setEditing(item.id)}
                  >
                    <Pencil aria-hidden />
                  </Button>
                  {remove && (
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      aria-label={`Delete ${name(item)}`}
                      disabled={pending}
                      onClick={() => {
                        if (!window.confirm(remove.confirm(item))) return;
                        start(async () => {
                          const result = await remove.action(item.id);
                          if (!result.ok) return toast.error(result.message);
                          toast.success(remove.done);
                          router.refresh();
                        });
                      }}
                    >
                      <Trash2 aria-hidden />
                    </Button>
                  )}
                </span>
              </li>
            ),
          )}
        </ul>
      ) : (
        empty && <p className="text-muted type-small">{empty}</p>
      )}
      {editing === 'new' ? (
        <div className="rounded-control border border-line-strong p-3 sm:p-4">{form(null, close)}</div>
      ) : (
        <Button
          size="sm"
          variant="secondary"
          className="justify-self-start"
          onClick={() => setEditing('new')}
        >
          <Plus aria-hidden /> {addLabel}
        </Button>
      )}
    </div>
  );
}

/** Save and Cancel under an inline form. */
export const FormButtons = ({
  pending,
  onCancel,
  label = 'Save',
}: {
  pending: boolean;
  onCancel: () => void;
  label?: string;
}) => (
  <div className="flex flex-wrap gap-2">
    <Button type="submit" size="sm" loading={pending}>
      {label}
    </Button>
    <Button type="button" size="sm" variant="ghost" onClick={onCancel}>
      Cancel
    </Button>
  </div>
);

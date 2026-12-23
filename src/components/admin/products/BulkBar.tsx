'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { bulkProductsAction } from '@/actions/admin-products';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { controlClasses, Field } from '@/components/ui/field';
import { parseRupees } from '@/lib/money';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import type { BulkOperation } from '@/server/admin/products';

const select = cn(controlClasses, 'h-10 px-3 type-small');

/** Actions for the selected products. Deleting can be undone from the "Deleted" filter. */
export function BulkBar({
  ids,
  deletedView,
  categories,
  onDone,
}: {
  ids: string[];
  deletedView: boolean;
  categories: { id: string; name: string; depth: number }[];
  onDone: () => void;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [dialog, setDialog] = useState<'category' | 'price' | 'delete' | null>(null);
  const [categoryId, setCategoryId] = useState('');
  const [price, setPrice] = useState({
    kind: 'percent' as 'percent' | 'fixed',
    direction: 'up' as 'up' | 'down',
    amount: '',
  });
  const [error, setError] = useState<string>();

  const run = (change: BulkOperation, done: (count: number) => string) =>
    start(async () => {
      setError(undefined);
      const result = await bulkProductsAction(ids, change);
      if (!result.ok) {
        setError(result.message);
        toast.error(result.message);
        return;
      }
      toast.success(
        done(result.count),
        change.op === 'delete'
          ? {
              action: {
                label: 'Undo',
                onClick: () => void bulkProductsAction(ids, { op: 'restore' }).then(() => router.refresh()),
              },
            }
          : undefined,
      );
      setDialog(null);
      onDone();
      router.refresh();
    });

  const plural = (count: number) => `${count} product${count === 1 ? '' : 's'}`;

  const priceAmount = () => {
    if (price.kind === 'percent') {
      const value = Number(price.amount);
      return Number.isInteger(value) && value > 0 ? value : null;
    }
    return parseRupees(price.amount);
  };

  return (
    <div
      role="toolbar"
      aria-label="Change the selected products"
      className="sticky top-[calc(var(--admin-bar,4rem)+0.5rem)] z-10 flex flex-wrap items-center gap-2 rounded-card border border-neon/40 bg-raised p-2 shadow-overlay"
    >
      <span className="px-2 font-medium type-small">{plural(ids.length)} selected</span>
      {deletedView ? (
        <Button
          size="sm"
          variant="secondary"
          loading={pending}
          onClick={() => run({ op: 'restore' }, (n) => `${plural(n)} restored as drafts.`)}
        >
          Restore
        </Button>
      ) : (
        <>
          <Button
            size="sm"
            variant="secondary"
            disabled={pending}
            onClick={() =>
              run({ op: 'publish' }, (n) =>
                n ? `${plural(n)} published.` : 'Nothing published: add a picture first.',
              )
            }
          >
            Publish
          </Button>
          <Button
            size="sm"
            variant="secondary"
            disabled={pending}
            onClick={() => run({ op: 'unpublish' }, (n) => `${plural(n)} moved to drafts.`)}
          >
            Unpublish
          </Button>
          <Button
            size="sm"
            variant="secondary"
            disabled={pending}
            onClick={() => run({ op: 'feature' }, (n) => `${plural(n)} featured.`)}
          >
            Feature
          </Button>
          <Button
            size="sm"
            variant="ghost"
            disabled={pending}
            onClick={() => run({ op: 'unfeature' }, (n) => `${plural(n)} no longer featured.`)}
          >
            Unfeature
          </Button>
          <Button size="sm" variant="secondary" disabled={pending} onClick={() => setDialog('category')}>
            Move category
          </Button>
          <Button size="sm" variant="secondary" disabled={pending} onClick={() => setDialog('price')}>
            Change price
          </Button>
          <Button size="sm" variant="danger" disabled={pending} onClick={() => setDialog('delete')}>
            Delete
          </Button>
        </>
      )}

      <Dialog open={dialog === 'category'} onOpenChange={(open) => !open && setDialog(null)}>
        <DialogContent
          title="Move to a category"
          description={`${plural(ids.length)} will move. Their cars and prices stay the same.`}
        >
          <Field label="New category" htmlFor="bulk-category" error={error}>
            <select
              id="bulk-category"
              value={categoryId}
              onChange={(event) => setCategoryId(event.target.value)}
              className={select}
            >
              <option value="">Choose a category</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {'\u2003'.repeat(category.depth)}
                  {category.name}
                </option>
              ))}
            </select>
          </Field>
          <Button
            loading={pending}
            disabled={!categoryId}
            onClick={() => run({ op: 'category', categoryId }, (n) => `${plural(n)} moved.`)}
          >
            Move products
          </Button>
        </DialogContent>
      </Dialog>

      <Dialog open={dialog === 'price'} onOpenChange={(open) => !open && setDialog(null)}>
        <DialogContent
          title="Change prices"
          description={`Every option of ${plural(ids.length)} changes. Sale prices move by the same amount. Percentages round to whole rupees.`}
        >
          <div className="grid grid-cols-2 gap-3">
            <Field label="Direction" htmlFor="bulk-direction">
              <select
                id="bulk-direction"
                value={price.direction}
                onChange={(event) => setPrice({ ...price, direction: event.target.value as 'up' | 'down' })}
                className={select}
              >
                <option value="up">Raise</option>
                <option value="down">Lower</option>
              </select>
            </Field>
            <Field label="By" htmlFor="bulk-kind">
              <select
                id="bulk-kind"
                value={price.kind}
                onChange={(event) => setPrice({ ...price, kind: event.target.value as 'percent' | 'fixed' })}
                className={select}
              >
                <option value="percent">Percent</option>
                <option value="fixed">Rupees</option>
              </select>
            </Field>
          </div>
          <Field
            label={price.kind === 'percent' ? 'Percent' : 'Amount in rupees'}
            htmlFor="bulk-amount"
            error={error}
          >
            <input
              id="bulk-amount"
              inputMode="decimal"
              value={price.amount}
              onChange={(event) => setPrice({ ...price, amount: event.target.value })}
              placeholder={price.kind === 'percent' ? '10' : '500'}
              className={cn(controlClasses, 'h-12 px-4 type-body')}
            />
          </Field>
          <Button
            loading={pending}
            disabled={!priceAmount()}
            onClick={() => {
              const amount = priceAmount();
              if (amount)
                run(
                  { op: 'price', kind: price.kind, direction: price.direction, amount },
                  (n) => `Prices changed for ${plural(n)}.`,
                );
            }}
          >
            Change prices
          </Button>
        </DialogContent>
      </Dialog>

      <Dialog open={dialog === 'delete'} onOpenChange={(open) => !open && setDialog(null)}>
        <DialogContent
          title={`Delete ${plural(ids.length)}?`}
          description="They leave the shop straight away. Past orders keep their details, and you can restore them from the Deleted filter."
        >
          <div className="flex flex-wrap gap-2">
            <Button
              variant="danger"
              loading={pending}
              onClick={() => run({ op: 'delete' }, (n) => `${plural(n)} deleted.`)}
            >
              Delete
            </Button>
            <Button variant="ghost" onClick={() => setDialog(null)}>
              Keep them
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

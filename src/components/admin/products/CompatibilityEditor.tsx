'use client';

import { Search, Trash2 } from 'lucide-react';
import { useId, useMemo, useState, useTransition } from 'react';
import { compatibilityOfAction } from '@/actions/admin-products';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/choice';
import { controlClasses } from '@/components/ui/field';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import type { VehicleOptions } from '@/server/admin/products';
import { ProductSearch } from './ProductSearch';

export type FitRow = {
  modelId: string;
  vehicleVariantId: string;
  yearFrom: number;
  yearTo: number | null;
  note: string;
};

const small = cn(controlClasses, 'h-9 px-2 type-small');
const THIS_YEAR = new Date().getFullYear();

/** Which cars a product fits: search and tick models, fine-tune years and variants, or copy another product's list. */
export function CompatibilityEditor({
  vehicles,
  rows,
  onRows,
  universal,
  onUniversal,
  productId,
  errors,
}: {
  vehicles: VehicleOptions;
  rows: FitRow[];
  onRows: (rows: FitRow[]) => void;
  universal: boolean;
  onUniversal: (value: boolean) => void;
  productId?: string;
  errors?: ({ yearTo?: { message?: string } } | undefined)[];
}) {
  const searchId = useId();
  const [q, setQ] = useState('');
  const [copying, startCopy] = useTransition();

  const models = useMemo(
    () =>
      vehicles.flatMap((make) =>
        make.models.map((model) => ({ ...model, make: make.name, label: `${make.name} ${model.name}` })),
      ),
    [vehicles],
  );
  const byId = useMemo(() => new Map(models.map((model) => [model.id, model])), [models]);
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const matches = words.length
    ? models.filter((model) => words.every((word) => model.label.toLowerCase().includes(word))).slice(0, 30)
    : [];
  const chosen = new Set(rows.filter((row) => !row.vehicleVariantId).map((row) => row.modelId));

  const toggle = (modelId: string) => {
    if (chosen.has(modelId))
      onRows(rows.filter((row) => !(row.modelId === modelId && !row.vehicleVariantId)));
    else {
      const model = byId.get(modelId)!;
      onRows([
        ...rows,
        { modelId, vehicleVariantId: '', yearFrom: model.yearFrom, yearTo: model.yearTo, note: '' },
      ]);
    }
  };
  const update = (index: number, change: Partial<FitRow>) =>
    onRows(rows.map((row, at) => (at === index ? { ...row, ...change } : row)));

  const copyFrom = (id: string, name: string) =>
    startCopy(async () => {
      const result = await compatibilityOfAction(id);
      if (!result.ok) return void toast.error(result.message);
      if (result.isUniversal) {
        onUniversal(true);
        return void toast.success(`${name} fits every car, so this one does too.`);
      }
      const key = (row: FitRow) => `${row.modelId}/${row.vehicleVariantId}/${row.yearFrom}`;
      const have = new Set(rows.map(key));
      const added = result.rows.filter((row) => !have.has(key(row)));
      onRows([...rows, ...added]);
      toast.success(
        added.length
          ? `Added ${added.length} car${added.length === 1 ? '' : 's'} from ${name}.`
          : `${name} has no cars this one is missing.`,
      );
    });

  return (
    <div className="grid gap-4">
      <Switch label="Universal: fits every car" checked={universal} onCheckedChange={onUniversal} />
      {universal ? (
        <p className="text-muted type-small">
          The shop shows this product for every car. Turn this off to pick cars.
        </p>
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="grid content-start gap-2">
              <label htmlFor={searchId} className="font-medium type-small">
                Find cars
              </label>
              <div className="relative">
                <Search
                  aria-hidden
                  className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted"
                />
                <input
                  id={searchId}
                  type="search"
                  value={q}
                  onChange={(event) => setQ(event.target.value)}
                  placeholder="For example: corolla, civic, suzuki"
                  autoComplete="off"
                  className={cn(controlClasses, 'h-10 pr-3 pl-9 type-small')}
                />
              </div>
              {words.length > 0 && (
                <ul
                  aria-label="Matching cars"
                  className="grid max-h-64 gap-0.5 overflow-y-auto rounded-control border border-line p-1"
                >
                  {matches.length ? (
                    matches.map((model) => (
                      <li key={model.id}>
                        <label className="flex cursor-pointer items-center gap-3 rounded-control px-2 py-2 type-small hover:bg-hover">
                          <input
                            type="checkbox"
                            checked={chosen.has(model.id)}
                            onChange={() => toggle(model.id)}
                            className="size-4 accent-[var(--color-neon)]"
                          />
                          <span className="flex-1">{model.label}</span>
                          <span className="type-mono-label text-muted">
                            {model.yearFrom}–{model.yearTo ?? 'now'}
                          </span>
                        </label>
                      </li>
                    ))
                  ) : (
                    <li className="px-2 py-2 text-muted type-small">
                      No cars match. Add them under Vehicles.
                    </li>
                  )}
                </ul>
              )}
            </div>
            <div aria-busy={copying || undefined}>
              <ProductSearch
                label="Copy cars from another product"
                exceptId={productId}
                showFits
                onPick={(product) => copyFrom(product.id, product.name)}
              />
            </div>
          </div>

          {rows.length ? (
            <div
              role="region"
              aria-label="Cars this product fits"
              tabIndex={0}
              className="relative overflow-x-auto outline-none"
            >
              <table className="w-full min-w-[640px] border-collapse text-left type-small">
                <thead className="border-b border-line type-mono-label text-muted">
                  <tr className="[&_th]:px-2 [&_th]:py-2 [&_th]:font-normal">
                    <th scope="col">Car</th>
                    <th scope="col">Variant</th>
                    <th scope="col">From</th>
                    <th scope="col">To</th>
                    <th scope="col">Note</th>
                    <th scope="col">
                      <span className="sr-only">Remove</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, index) => {
                    const model = byId.get(row.modelId);
                    const label = model?.label ?? 'Unknown car';
                    return (
                      <tr
                        key={`${row.modelId}-${index}`}
                        className="border-b border-line last:border-0 [&_td]:px-2 [&_td]:py-2"
                      >
                        <td className="font-medium whitespace-nowrap">{label}</td>
                        <td>
                          <select
                            aria-label={`${label} variant`}
                            value={row.vehicleVariantId}
                            onChange={(event) => update(index, { vehicleVariantId: event.target.value })}
                            className={small}
                          >
                            <option value="">Every variant</option>
                            {model?.variants.map((variant) => (
                              <option key={variant.id} value={variant.id}>
                                {variant.name}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td>
                          <input
                            aria-label={`${label} first year`}
                            type="number"
                            min={1950}
                            max={THIS_YEAR + 2}
                            value={row.yearFrom}
                            onChange={(event) =>
                              update(index, { yearFrom: Number(event.target.value) || row.yearFrom })
                            }
                            className={cn(small, 'w-24')}
                          />
                        </td>
                        <td>
                          <input
                            aria-label={`${label} last year, empty if still made`}
                            type="number"
                            min={1950}
                            max={THIS_YEAR + 2}
                            value={row.yearTo ?? ''}
                            placeholder="now"
                            aria-invalid={errors?.[index]?.yearTo ? true : undefined}
                            onChange={(event) =>
                              update(index, {
                                yearTo: event.target.value ? Number(event.target.value) : null,
                              })
                            }
                            className={cn(small, 'w-24')}
                          />
                          {errors?.[index]?.yearTo?.message && (
                            <p className="text-danger-ink type-small">{errors[index]!.yearTo!.message}</p>
                          )}
                        </td>
                        <td>
                          <input
                            aria-label={`${label} note`}
                            value={row.note}
                            maxLength={120}
                            placeholder="Optional"
                            onChange={(event) => update(index, { note: event.target.value })}
                            className={cn(small, 'min-w-32')}
                          />
                        </td>
                        <td>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Remove ${label}`}
                            onClick={() => onRows(rows.filter((_, at) => at !== index))}
                          >
                            <Trash2 aria-hidden />
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="rounded-card border border-dashed border-warn-ink/50 p-4 text-warn-ink type-small">
              No cars yet. Customers who choose a car will not see this product until you add some, or mark it
              universal.
            </p>
          )}
        </>
      )}
    </div>
  );
}

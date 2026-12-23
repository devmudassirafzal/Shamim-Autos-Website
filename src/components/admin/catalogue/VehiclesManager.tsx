'use client';

import { ChevronDown, Pencil, Plus, Trash2, Upload } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import {
  deleteVehicleAction,
  importVehiclesAction,
  saveMakeAction,
  saveModelAction,
  saveVehicleVariantAction,
} from '@/actions/admin-catalogue';
import { Panel, Tag } from '@/components/admin/ui';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field, Input } from '@/components/ui/field';
import type { ActionResult } from '@/lib/action-result';
import { toast } from '@/lib/toast';
import { cn, slugify } from '@/lib/utils';
import type { VehicleTree } from '@/server/admin/vehicles';

type Make = VehicleTree[number];
type Model = Make['models'][number];
type Editing =
  | { kind: 'make'; make?: Make }
  | { kind: 'model'; makeId: string; model?: Model }
  | { kind: 'variant'; modelId: string; variant?: Model['variants'][number] };

const TEMPLATE =
  'make,model,year_from,year_to,variant,engine_cc,fuel\nToyota,Corolla,2014,2020,1.3 GLi,1300,Petrol\nSuzuki,Alto,2019,,VXL AGS,660,Petrol\n';

function VehicleForm({ editing, onDone }: { editing: Editing; onDone: () => void }) {
  const router = useRouter();
  const [saving, start] = useTransition();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string>();

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
    start(async () => {
      let result: ActionResult<{ id: string }>;
      if (editing.kind === 'make')
        result = await saveMakeAction({
          id: editing.make?.id ?? '',
          name: form.name,
          slug: slugify(form.name ?? ''),
          isActive: form.isActive === 'on',
        });
      else if (editing.kind === 'model')
        result = await saveModelAction({
          id: editing.model?.id ?? '',
          makeId: editing.makeId,
          name: form.name,
          slug: slugify(form.name ?? ''),
          yearFrom: form.yearFrom,
          yearTo: form.yearTo,
          isActive: form.isActive === 'on',
        });
      else
        result = await saveVehicleVariantAction({
          id: editing.variant?.id ?? '',
          modelId: editing.modelId,
          name: form.name,
          engineCc: form.engineCc,
          fuel: form.fuel,
        });
      if (!result.ok) {
        setErrors(result.fields ?? {});
        setMessage(result.fields ? undefined : result.message);
        return;
      }
      toast.success('Saved.');
      onDone();
      router.refresh();
    });
  };

  const current =
    editing.kind === 'make' ? editing.make : editing.kind === 'model' ? editing.model : editing.variant;
  return (
    <form onSubmit={submit} noValidate className="grid gap-4">
      <Field
        label={editing.kind === 'make' ? 'Make' : editing.kind === 'model' ? 'Model' : 'Variant'}
        htmlFor="vehicle-name"
        error={errors.name ?? errors.slug}
      >
        <Input
          id="vehicle-name"
          name="name"
          defaultValue={current?.name}
          autoFocus
          aria-invalid={errors.name || errors.slug ? true : undefined}
        />
      </Field>
      {editing.kind === 'model' && (
        <div className="grid grid-cols-2 gap-3">
          <Field label="First year" htmlFor="vehicle-from" error={errors.yearFrom}>
            <Input
              id="vehicle-from"
              name="yearFrom"
              inputMode="numeric"
              defaultValue={editing.model?.yearFrom ?? ''}
            />
          </Field>
          <Field label="Last year" htmlFor="vehicle-to" hint="Empty if still made." error={errors.yearTo}>
            <Input
              id="vehicle-to"
              name="yearTo"
              inputMode="numeric"
              defaultValue={editing.model?.yearTo ?? ''}
            />
          </Field>
        </div>
      )}
      {editing.kind === 'variant' && (
        <div className="grid grid-cols-2 gap-3">
          <Field label="Engine (cc)" htmlFor="vehicle-cc" error={errors.engineCc}>
            <Input
              id="vehicle-cc"
              name="engineCc"
              inputMode="numeric"
              defaultValue={editing.variant?.engineCc ?? ''}
            />
          </Field>
          <Field label="Fuel" htmlFor="vehicle-fuel" error={errors.fuel}>
            <Input
              id="vehicle-fuel"
              name="fuel"
              defaultValue={editing.variant?.fuel ?? ''}
              placeholder="Petrol"
            />
          </Field>
        </div>
      )}
      {editing.kind !== 'variant' && (
        <label className="flex items-center gap-2 type-small">
          <input
            type="checkbox"
            name="isActive"
            defaultChecked={
              editing.kind === 'make' ? (editing.make?.isActive ?? true) : (editing.model?.isActive ?? true)
            }
            className="size-4 accent-[var(--color-neon)]"
          />
          Shown in the car picker
        </label>
      )}
      {message && (
        <p role="alert" className="text-danger-ink type-small">
          {message}
        </p>
      )}
      <Button type="submit" loading={saving}>
        Save
      </Button>
    </form>
  );
}

function CsvImport() {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [problem, setProblem] = useState<string>();
  const pick = (file: File | undefined) => {
    if (!file) return;
    setProblem(undefined);
    start(async () => {
      const result = await importVehiclesAction(await file.text());
      if (!result.ok) return setProblem(result.message);
      toast.success(`${result.rows} rows read, ${result.added} new makes, models or variants added.`);
      router.refresh();
    });
  };
  const templateHref = `data:text/csv;charset=utf-8,${encodeURIComponent(TEMPLATE)}`;
  return (
    <Panel title="Import cars from a file">
      <p className="text-muted type-small">
        A CSV with the columns make, model, year_from, year_to, variant, engine_cc and fuel. Cars already
        listed are kept; only what is missing is added. A wider year range widens the model.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" size="sm" loading={busy} asChild={!busy}>
          {busy ? (
            'Importing'
          ) : (
            <label className="cursor-pointer">
              <Upload aria-hidden className="size-4" /> Choose a CSV file
              <input
                type="file"
                accept=".csv,text/csv"
                className="sr-only"
                onChange={(event) => {
                  pick(event.target.files?.[0]);
                  event.target.value = '';
                }}
              />
            </label>
          )}
        </Button>
        <Button variant="ghost" size="sm" asChild>
          <a href={templateHref} download="cars-template.csv">
            Download the template
          </a>
        </Button>
      </div>
      {problem && (
        <p role="alert" className="text-danger-ink type-small">
          {problem}
        </p>
      )}
    </Panel>
  );
}

export function VehiclesManager({ makes }: { makes: VehicleTree }) {
  const router = useRouter();
  const [open, setOpen] = useState<string | null>(null);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [, start] = useTransition();
  const remove = (kind: 'make' | 'model' | 'variant', id: string, name: string) => {
    if (!window.confirm(`Delete ${name}? This cannot be undone.`)) return;
    start(async () => {
      const result = await deleteVehicleAction(kind, id);
      if (!result.ok) return void toast.error(result.message);
      toast.success(`${name} deleted.`);
      router.refresh();
    });
  };
  const title = editing
    ? `${(editing.kind === 'make' ? editing.make : editing.kind === 'model' ? editing.model : editing.variant) ? 'Edit' : 'Add'} ${editing.kind}`
    : '';

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_22rem]">
      <div className="grid content-start gap-3">
        <div className="flex justify-end">
          <Button variant="secondary" size="sm" onClick={() => setEditing({ kind: 'make' })}>
            <Plus aria-hidden className="size-4" /> Add make
          </Button>
        </div>
        <ul className="grid gap-2">
          {makes.map((make) => {
            const expanded = open === make.id;
            return (
              <li key={make.id} className="rounded-card border border-line bg-surface">
                <div className="flex items-center gap-2 p-2 pl-4">
                  <button
                    type="button"
                    aria-expanded={expanded}
                    onClick={() => setOpen(expanded ? null : make.id)}
                    className="flex min-h-11 flex-1 items-center gap-3 text-left"
                  >
                    <ChevronDown
                      aria-hidden
                      className={cn(
                        'size-4 text-muted transition-transform duration-fast',
                        expanded && 'rotate-180',
                      )}
                    />
                    <span className="font-medium">{make.name}</span>
                    <span className="type-mono-label text-muted">{make.models.length} models</span>
                    {!make.isActive && <Tag>Hidden</Tag>}
                  </button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Edit ${make.name}`}
                    onClick={() => setEditing({ kind: 'make', make })}
                  >
                    <Pencil aria-hidden />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Delete ${make.name}`}
                    onClick={() => remove('make', make.id, make.name)}
                  >
                    <Trash2 aria-hidden />
                  </Button>
                </div>
                {expanded && (
                  <div className="grid gap-2 border-t border-line p-3">
                    {make.models.map((model) => (
                      <div key={model.id} className="grid gap-2 rounded-control border border-line p-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="mr-auto">
                            <span className="font-medium">{model.name}</span>{' '}
                            <span className="text-muted tabular-nums type-small">
                              {model.yearFrom}–{model.yearTo ?? 'now'}
                            </span>{' '}
                            {!model.isActive && <Tag>Hidden</Tag>}
                            <span className="block type-mono-label text-muted">
                              {model._count.compatibility} product fits
                            </span>
                          </span>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setEditing({ kind: 'variant', modelId: model.id })}
                          >
                            <Plus aria-hidden className="size-4" /> Variant
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Edit ${make.name} ${model.name}`}
                            onClick={() => setEditing({ kind: 'model', makeId: make.id, model })}
                          >
                            <Pencil aria-hidden />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Delete ${make.name} ${model.name}`}
                            onClick={() => remove('model', model.id, `${make.name} ${model.name}`)}
                          >
                            <Trash2 aria-hidden />
                          </Button>
                        </div>
                        {model.variants.length > 0 && (
                          <ul className="flex flex-wrap gap-2">
                            {model.variants.map((variant) => (
                              <li
                                key={variant.id}
                                className="inline-flex items-center gap-1 rounded-pill border border-line-strong py-0.5 pr-1 pl-3 type-small"
                              >
                                {variant.name}
                                {variant.engineCc && (
                                  <span className="text-muted">· {variant.engineCc} cc</span>
                                )}
                                <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  aria-label={`Edit ${variant.name}`}
                                  onClick={() => setEditing({ kind: 'variant', modelId: model.id, variant })}
                                >
                                  <Pencil aria-hidden />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  aria-label={`Delete ${variant.name}`}
                                  onClick={() => remove('variant', variant.id, variant.name)}
                                >
                                  <Trash2 aria-hidden />
                                </Button>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    ))}
                    <Button
                      variant="secondary"
                      size="sm"
                      className="justify-self-start"
                      onClick={() => setEditing({ kind: 'model', makeId: make.id })}
                    >
                      <Plus aria-hidden className="size-4" /> Add a {make.name} model
                    </Button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </div>
      <div className="grid content-start gap-6">
        <CsvImport />
      </div>
      <Dialog open={Boolean(editing)} onOpenChange={(value) => !value && setEditing(null)}>
        <DialogContent title={title}>
          {editing && <VehicleForm editing={editing} onDone={() => setEditing(null)} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}

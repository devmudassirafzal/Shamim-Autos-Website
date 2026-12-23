'use client';

import { CircleAlert, CircleCheck, FileSpreadsheet, RotateCcw } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { existingSkusAction, importChunkAction } from '@/actions/admin-import';
import { Panel, Tag } from '@/components/admin/ui';
import { Button } from '@/components/ui/button';
import { controlClasses } from '@/components/ui/field';
import { formatPaisa } from '@/lib/money';
import {
  applyMapping,
  crossCheck,
  type FieldKey,
  guessMapping,
  IMPORT_CHUNK,
  type Mapping,
  missingRequired,
  parseCsv,
  type RawRow,
  type RowResult,
  toCsv,
  validateRow,
} from '@/lib/product-import';
import { cn } from '@/lib/utils';
import type { GroupOutcome, LookupData } from '@/server/admin/product-import';

type Field = { key: FieldKey; label: string; required: boolean };
type Step = 'file' | 'map' | 'preview' | 'running' | 'done';
type Sheet = { name: string; headers: string[]; rows: unknown[][] };

const MAX_ROWS = 5000;

async function readFile(file: File): Promise<Sheet> {
  if (/\.xlsx$/i.test(file.name)) {
    const { default: readXlsxFile } = await import('read-excel-file/browser');
    const sheets = await readXlsxFile(file);
    const data = (sheets[0]?.data ?? []).filter((row) =>
      row.some((cell) => cell !== null && String(cell).trim() !== ''),
    );
    return {
      name: file.name,
      headers: (data[0] ?? []).map((cell) => String(cell ?? '').trim()),
      rows: data.slice(1),
    };
  }
  if (/\.csv$/i.test(file.name) || file.type === 'text/csv') {
    const data = parseCsv(await file.text());
    return { name: file.name, headers: (data[0] ?? []).map((cell) => cell.trim()), rows: data.slice(1) };
  }
  throw new Error('Choose a .csv or .xlsx file.');
}

function downloadReport(outcomes: GroupOutcome[]) {
  const csv = toCsv([
    ['Lines', 'Product', 'Result', 'Notes'],
    ...outcomes.map((item) => [item.lines.join(' '), item.name, item.result, item.notes.join(' ')]),
  ]);
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  link.download = 'import-report.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

export function ImportWizard({ lookups, fields }: { lookups: LookupData; fields: Field[] }) {
  const maps = useMemo(
    () => ({
      categories: new Map(lookups.categories),
      brands: new Map(lookups.brands),
      models: new Map(lookups.models),
    }),
    [lookups],
  );
  const [step, setStep] = useState<Step>('file');
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [mapping, setMapping] = useState<Mapping>({});
  const [results, setResults] = useState<(RowResult & { raw: RawRow; exists: boolean })[]>([]);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [outcomes, setOutcomes] = useState<GroupOutcome[]>([]);
  const [show, setShow] = useState<'all' | 'errors'>('all');

  const restart = () => {
    setStep('file');
    setSheet(null);
    setResults([]);
    setOutcomes([]);
    setError(undefined);
  };

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setError(undefined);
    setBusy(true);
    try {
      const read = await readFile(file);
      if (!read.headers.length || !read.rows.length)
        throw new Error('This file has no rows under the headings.');
      if (read.rows.length > MAX_ROWS)
        throw new Error(
          `This file has ${read.rows.length} rows. Split it into parts of ${MAX_ROWS} or fewer.`,
        );
      setSheet(read);
      setMapping(guessMapping(read.headers));
      setStep('map');
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'This file could not be read.');
    } finally {
      setBusy(false);
    }
  };

  const preview = async () => {
    if (!sheet) return;
    setBusy(true);
    setError(undefined);
    const raws = sheet.rows.map((cells) => applyMapping(cells, mapping));
    const checked = crossCheck(raws.map((raw, index) => validateRow(raw, index + 2, maps)));
    const found = await existingSkusAction(raws.map((raw) => raw.sku).filter(Boolean));
    setBusy(false);
    if (!found.ok) return setError(found.message);
    const existing = new Set(found.skus);
    setResults(
      checked.map((result, index) => ({
        ...result,
        raw: raws[index]!,
        exists: existing.has(result.sku.toUpperCase()),
      })),
    );
    setShow(checked.some((result) => result.errors.length) ? 'errors' : 'all');
    setStep('preview');
  };

  const run = async () => {
    const good = results.filter((result) => result.row);
    // Options of one product stay in the same part, so the product is saved whole.
    const groups = new Map<string, typeof good>();
    for (const result of good)
      groups.set(result.row!.slug, [...(groups.get(result.row!.slug) ?? []), result]);
    const chunks: (typeof good)[] = [];
    let chunk: typeof good = [];
    for (const group of groups.values()) {
      if (chunk.length && chunk.length + group.length > IMPORT_CHUNK) {
        chunks.push(chunk);
        chunk = [];
      }
      chunk.push(...group.slice(0, IMPORT_CHUNK));
    }
    if (chunk.length) chunks.push(chunk);

    setStep('running');
    setProgress(0);
    const done: GroupOutcome[] = results
      .filter((result) => !result.row)
      .map((result) => ({
        lines: [result.line],
        name: result.name || result.sku || '(no name)',
        result: 'failed',
        notes: result.errors,
      }));
    for (const [index, part] of chunks.entries()) {
      const response = await importChunkAction(
        part.map((result) => ({ line: result.line, values: result.raw })),
      );
      if (response.ok) done.push(...response.outcomes);
      else
        done.push(
          ...part.map((result) => ({
            lines: [result.line],
            name: result.name,
            result: 'failed' as const,
            notes: [response.message],
          })),
        );
      setProgress(Math.round(((index + 1) / chunks.length) * 100));
    }
    setOutcomes(done.sort((a, b) => a.lines[0]! - b.lines[0]!));
    setStep('done');
  };

  const counts = {
    create: results.filter((result) => result.row && !result.exists).length,
    update: results.filter((result) => result.row && result.exists).length,
    errors: results.filter((result) => !result.row).length,
  };
  const missing = missingRequired(mapping);

  return (
    <Panel title={step === 'done' ? 'Import finished' : '2. Import a file'} aria-live="polite">
      <ol aria-label="Steps" className="flex flex-wrap gap-2 type-mono-label">
        {(['file', 'map', 'preview', 'done'] as const).map((name, index) => {
          const labels = { file: 'Choose file', map: 'Match columns', preview: 'Check rows', done: 'Report' };
          const order = ['file', 'map', 'preview', 'running', 'done'];
          const current = order.indexOf(step) >= order.indexOf(name) && (name !== 'done' || step === 'done');
          return (
            <li
              key={name}
              aria-current={step === name || (name === 'preview' && step === 'running') ? 'step' : undefined}
              className={cn(
                'rounded-pill border px-3 py-1',
                current ? 'border-neon text-fg' : 'border-line-strong text-muted',
              )}
            >
              {index + 1}. {labels[name]}
            </li>
          );
        })}
      </ol>

      {step === 'file' && (
        <label
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault();
            void pick(event.dataTransfer.files[0]);
          }}
          className="grid cursor-pointer justify-items-center gap-2 rounded-card border-2 border-dashed border-line-strong p-8 text-center hover:border-neon"
          aria-busy={busy || undefined}
        >
          <FileSpreadsheet aria-hidden className="size-10 text-muted" />
          <span className="font-medium">
            {busy ? 'Reading the file…' : 'Choose or drop a .xlsx or .csv file'}
          </span>
          <span className="text-muted type-small">
            Up to {MAX_ROWS.toLocaleString('en-PK')} rows. Nothing is saved until you press Import.
          </span>
          <input
            type="file"
            accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            className="sr-only"
            onChange={(event) => void pick(event.target.files?.[0])}
          />
        </label>
      )}

      {step === 'map' && sheet && (
        <div className="grid gap-4">
          <p className="type-small">
            <b>{sheet.name}</b>: {sheet.rows.length} row{sheet.rows.length === 1 ? '' : 's'}. Match each field
            to a column of your file. Fields marked * are needed.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            {fields.map((field) => (
              <label key={field.key} className="grid gap-1 type-small">
                <span>
                  {field.label}
                  {field.required && <span className="text-danger-ink"> *</span>}
                </span>
                <select
                  value={mapping[field.key] ?? ''}
                  onChange={(event) =>
                    setMapping({
                      ...mapping,
                      [field.key]: event.target.value === '' ? undefined : Number(event.target.value),
                    })
                  }
                  className={cn(
                    controlClasses,
                    'h-10 px-3 type-small',
                    field.required && mapping[field.key] === undefined && 'border-danger-ink',
                  )}
                >
                  <option value="">Not in my file</option>
                  {sheet.headers.map((header, index) => (
                    <option key={index} value={index}>
                      {header || `Column ${index + 1}`}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
          {missing.length > 0 && (
            <p role="alert" className="text-danger-ink type-small">
              Match these fields first: {missing.join(', ')}.
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => void preview()} disabled={missing.length > 0} loading={busy}>
              Check the rows
            </Button>
            <Button variant="ghost" onClick={restart}>
              Choose another file
            </Button>
          </div>
        </div>
      )}

      {step === 'preview' && (
        <div className="grid gap-4">
          <div className="flex flex-wrap gap-2">
            <Tag tone="good">{counts.create} new</Tag>
            <Tag tone="info">{counts.update} to update</Tag>
            <Tag tone={counts.errors ? 'bad' : 'muted'}>{counts.errors} with problems</Tag>
          </div>
          {counts.errors > 0 && (
            <p className="text-muted type-small">
              Rows with problems are skipped. Fix them in your file and import it again, or import the good
              rows now.
            </p>
          )}
          <div className="flex gap-2" role="group" aria-label="Rows to show">
            <Button
              size="sm"
              variant={show === 'all' ? 'secondary' : 'ghost'}
              aria-pressed={show === 'all'}
              onClick={() => setShow('all')}
            >
              All rows
            </Button>
            <Button
              size="sm"
              variant={show === 'errors' ? 'secondary' : 'ghost'}
              aria-pressed={show === 'errors'}
              onClick={() => setShow('errors')}
              disabled={!counts.errors}
            >
              Only problems
            </Button>
          </div>
          <div
            role="region"
            aria-label="Rows in the file"
            tabIndex={0}
            className="relative max-h-[28rem] overflow-auto rounded-card border border-line outline-none"
          >
            <table className="w-full min-w-[640px] border-collapse text-left type-small">
              <thead className="sticky top-0 bg-raised type-mono-label text-muted">
                <tr className="[&_th]:px-3 [&_th]:py-2 [&_th]:font-normal">
                  <th scope="col">Line</th>
                  <th scope="col">SKU</th>
                  <th scope="col">Product</th>
                  <th scope="col">Price</th>
                  <th scope="col">Result</th>
                </tr>
              </thead>
              <tbody>
                {results
                  .filter((result) => show === 'all' || result.errors.length)
                  .slice(0, 500)
                  .map((result) => (
                    <tr key={result.line} className="border-t border-line align-top [&_td]:px-3 [&_td]:py-2">
                      <td className="tabular-nums">{result.line}</td>
                      <td className="font-mono">{result.sku || '—'}</td>
                      <td>
                        {result.name || '—'}
                        {result.row && result.row.option !== 'Standard' && (
                          <span className="text-muted"> · {result.row.option}</span>
                        )}
                      </td>
                      <td className="tabular-nums">
                        {result.row ? formatPaisa(result.row.salePaisa ?? result.row.pricePaisa) : ''}
                      </td>
                      <td>
                        {result.errors.length ? (
                          <ul className="grid gap-1 text-danger-ink">
                            {result.errors.map((problem) => (
                              <li key={problem} className="flex gap-1">
                                <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
                                {problem}
                              </li>
                            ))}
                          </ul>
                        ) : result.exists ? (
                          <Tag tone="info">Update</Tag>
                        ) : (
                          <Tag tone="good">New</Tag>
                        )}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
          {results.length > 500 && <p className="text-muted type-small">Showing the first 500 rows.</p>}
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => void run()} disabled={!counts.create && !counts.update}>
              Import {counts.create + counts.update} row{counts.create + counts.update === 1 ? '' : 's'}
            </Button>
            <Button variant="ghost" onClick={() => setStep('map')}>
              Back to columns
            </Button>
          </div>
        </div>
      )}

      {step === 'running' && (
        <div className="grid gap-3" role="status">
          <p className="type-small">Importing… keep this page open. Pictures take a moment each.</p>
          <div
            className="h-2 overflow-hidden rounded-pill bg-raised"
            role="progressbar"
            aria-valuenow={progress}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Import progress"
          >
            <div
              className="h-full origin-left bg-neon transition-transform duration-base"
              style={{ transform: `scaleX(${progress / 100})` }}
            />
          </div>
          <p className="type-mono-label text-muted">{progress}%</p>
        </div>
      )}

      {step === 'done' && (
        <div className="grid gap-4">
          <ul className="grid gap-2 sm:grid-cols-3">
            {(
              [
                ['created', 'Products added', 'good'],
                ['updated', 'Products updated', 'info'],
                ['failed', 'Skipped', 'bad'],
              ] as const
            ).map(([key, label]) => (
              <li key={key} className="grid gap-1 rounded-card border border-line bg-raised p-4">
                <span className="text-muted type-small">{label}</span>
                <span className="type-h2 tabular-nums">
                  {outcomes.filter((item) => item.result === key).length}
                </span>
              </li>
            ))}
          </ul>
          {outcomes.some((item) => item.notes.length) && (
            <ul className="grid max-h-80 gap-2 overflow-y-auto">
              {outcomes
                .filter((item) => item.notes.length)
                .map((item) => (
                  <li
                    key={item.lines.join('-')}
                    className="grid gap-1 rounded-control border border-line p-3 type-small"
                  >
                    <span className="flex items-center gap-2 font-medium">
                      {item.result === 'failed' ? (
                        <CircleAlert aria-hidden className="size-4 text-danger-ink" />
                      ) : (
                        <CircleCheck aria-hidden className="size-4 text-accent-ink" />
                      )}
                      Line {item.lines.join(', ')}: {item.name}
                    </span>
                    {item.notes.map((note) => (
                      <span key={note} className="text-muted">
                        {note}
                      </span>
                    ))}
                  </li>
                ))}
            </ul>
          )}
          <div className="flex flex-wrap gap-2">
            <Button asChild>
              <Link href="/admin/products?sort=updated">See the products</Link>
            </Button>
            <Button variant="secondary" onClick={() => downloadReport(outcomes)}>
              Download the report
            </Button>
            <Button variant="ghost" onClick={restart}>
              <RotateCcw aria-hidden className="size-4" /> Import another file
            </Button>
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="flex items-start gap-2 text-danger-ink type-small">
          <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          {error}
        </p>
      )}
    </Panel>
  );
}

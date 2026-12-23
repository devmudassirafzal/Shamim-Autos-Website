'use client';

import { FileCheck2, Upload } from 'lucide-react';
import { useId } from 'react';
import { Field, Input } from '@/components/ui/field';
import { PROOF_TYPES } from '@/lib/upload-proof';
import { cn } from '@/lib/utils';

type ProofFieldsProps = {
  file: File | null;
  onFile: (file: File | null) => void;
  reference: string;
  onReference: (reference: string) => void;
  fileError?: string;
};

/** Screenshot picker and transaction ID, used at checkout and on the order page. */
export function ProofFields({ file, onFile, reference, onReference, fileError }: ProofFieldsProps) {
  const id = useId();
  return (
    <div className="grid items-start gap-4 sm:grid-cols-2">
      <Field
        label="Payment screenshot or receipt"
        htmlFor={`${id}-file`}
        hint="JPG, PNG or PDF, up to 4 MB"
        error={fileError}
      >
        {/* The real input covers the box, so tapping, keyboard and drag and drop all work. */}
        <span
          className={cn(
            'relative flex h-12 items-center gap-3 rounded-control border border-dashed border-control bg-surface px-4 transition-colors type-body focus-within:border-accent-ink focus-within:shadow-glow-sm hover:border-fg',
            fileError && 'border-danger-ink',
          )}
        >
          {file ? (
            <FileCheck2 className="size-5 shrink-0 text-accent-ink" aria-hidden />
          ) : (
            <Upload className="size-5 shrink-0 text-muted" aria-hidden />
          )}
          <span className={cn('truncate', !file && 'text-muted')}>{file ? file.name : 'Choose a file'}</span>
          <input
            id={`${id}-file`}
            type="file"
            accept={PROOF_TYPES}
            aria-describedby={`${id}-file-note`}
            onChange={(event) => onFile(event.target.files?.[0] ?? null)}
            className="absolute inset-0 cursor-pointer opacity-0"
          />
        </span>
      </Field>
      <Field label="Transaction ID" htmlFor={`${id}-reference`} hint="From the payment message or receipt">
        <Input
          id={`${id}-reference`}
          value={reference}
          maxLength={40}
          autoComplete="off"
          spellCheck={false}
          aria-describedby={`${id}-reference-note`}
          onChange={(event) => onReference(event.target.value.replace(/[^A-Za-z0-9-]/g, ''))}
          className="font-mono"
        />
      </Field>
    </div>
  );
}

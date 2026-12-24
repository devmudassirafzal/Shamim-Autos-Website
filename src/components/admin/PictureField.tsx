'use client';

import { ImagePlus, Trash2 } from 'lucide-react';
import Image from 'next/image';
import { useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { upload } from './products/MediaManager';

/** One picture: a category image or banner, or a brand logo. */
export function PictureField({
  label,
  hint,
  value,
  onChange,
  folder,
  wide = false,
  error,
}: {
  label: string;
  hint?: string;
  value: string | null | undefined;
  onChange: (url: string | null) => void;
  folder: 'categories' | 'brands' | 'content';
  wide?: boolean;
  error?: string;
}) {
  const id = useId();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string>();
  const message = problem ?? error;

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setProblem(undefined);
    const result = await upload(file, folder);
    setBusy(false);
    if (result.ok) onChange(result.item.url);
    else setProblem(result.message);
  };

  return (
    <div className="grid gap-2">
      <span id={`${id}-label`} className="font-medium type-small">
        {label}
      </span>
      <div className="flex flex-wrap items-center gap-3">
        <div
          className={cn(
            'relative overflow-hidden rounded-control border border-line bg-raised',
            wide ? 'aspect-[3/1] w-full max-w-sm' : 'size-20',
          )}
        >
          {value ? (
            <Image src={value} alt="" fill sizes={wide ? '384px' : '80px'} className="object-cover" />
          ) : (
            <span className="absolute inset-0 grid place-items-center type-mono-label text-muted">None</span>
          )}
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" loading={busy} asChild={!busy}>
            {busy ? (
              'Uploading'
            ) : (
              <label htmlFor={id} className="cursor-pointer">
                <ImagePlus aria-hidden className="size-4" /> {value ? 'Replace' : 'Upload'}
              </label>
            )}
          </Button>
          {value && (
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Remove ${label.toLowerCase()}`}
              onClick={() => onChange(null)}
            >
              <Trash2 aria-hidden />
            </Button>
          )}
        </div>
        <input
          id={id}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          aria-labelledby={`${id}-label`}
          className="sr-only"
          onChange={(event) => {
            void pick(event.target.files?.[0]);
            event.target.value = '';
          }}
        />
      </div>
      {(message || hint) && (
        <p
          className={cn('type-small', message ? 'text-danger-ink' : 'text-muted')}
          role={message ? 'alert' : undefined}
        >
          {message ?? hint}
        </p>
      )}
    </div>
  );
}

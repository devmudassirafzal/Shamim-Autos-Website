'use client';

import { ImagePlus, LoaderCircle, X } from 'lucide-react';
import { type DragEvent, useEffect, useId, useRef, useState } from 'react';
import { shrinkImage } from '@/lib/shrink-image';
import { cn } from '@/lib/utils';

export type Photo = { id: string; blob: Blob; url: string; name: string };

type Props = {
  photos: Photo[];
  onChange: (photos: Photo[]) => void;
  max: number;
  error?: string;
  disabled?: boolean;
};

const ACCEPT = 'image/jpeg,image/png,image/webp';
// Five photos together stay under the server's 4.4 MB limit.
const MAX_EACH = 850_000;

/** Drop, choose or take up to `max` photos. Each one is made smaller on the phone before it is sent. */
export function PhotoDrop({ photos, onChange, max, error, disabled }: Props) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string>();
  const latest = useRef(photos);
  useEffect(() => {
    latest.current = photos;
  });

  // Frees the previews when the form goes away.
  useEffect(() => () => latest.current.forEach((photo) => URL.revokeObjectURL(photo.url)), []);

  async function add(files: File[]) {
    setNote(undefined);
    const pictures = files.filter((file) => ACCEPT.split(',').includes(file.type));
    if (pictures.length < files.length) setNote('Only JPG, PNG or WebP pictures can be added.');
    const room = max - photos.length;
    if (pictures.length > room) setNote(`You can add up to ${max} photos.`);
    const chosen = pictures.slice(0, Math.max(0, room));
    if (!chosen.length) return;
    setBusy(true);
    const added: Photo[] = [];
    for (const file of chosen) {
      let blob = await shrinkImage(file, { maxSide: 1600, quality: 0.8, minBytes: 300_000 });
      if (blob.size > MAX_EACH) blob = await shrinkImage(file, { maxSide: 1200, quality: 0.72, minBytes: 0 });
      if (blob.size > MAX_EACH) {
        setNote(`${file.name} is too large. Please choose a smaller photo.`);
        continue;
      }
      added.push({ id: crypto.randomUUID(), blob, url: URL.createObjectURL(blob), name: file.name });
    }
    setBusy(false);
    onChange([...latest.current, ...added]);
  }

  function remove(photo: Photo) {
    URL.revokeObjectURL(photo.url);
    onChange(photos.filter((item) => item.id !== photo.id));
  }

  const drop = (event: DragEvent) => {
    event.preventDefault();
    setOver(false);
    if (!disabled) void add([...event.dataTransfer.files]);
  };

  const message = error ?? note;
  const full = photos.length >= max;

  return (
    <div className="grid gap-3">
      <p className="font-medium type-small" id={`${id}-label`}>
        Photos (optional, up to {max})
      </p>
      <div
        onDragOver={(event) => {
          event.preventDefault();
          if (!disabled && !full) setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={drop}
        className={cn(
          'relative grid gap-4 rounded-card border border-dashed p-4 transition-[border-color,background-color] duration-fast sm:p-5',
          over ? 'border-neon bg-neon/5' : 'border-control',
          error && 'border-danger-ink',
        )}
      >
        {photos.length > 0 && (
          <ul className="grid grid-cols-3 gap-3 sm:grid-cols-5" aria-label="Chosen photos">
            {photos.map((photo, index) => (
              <li
                key={photo.id}
                className="relative aspect-square animate-pop-in overflow-hidden rounded-control bg-raised"
              >
                {/* A local preview of the customer's own photo; next/image cannot show these. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photo.url} alt={`Photo ${index + 1}`} className="size-full object-cover" />
                <button
                  type="button"
                  onClick={() => remove(photo)}
                  disabled={disabled}
                  aria-label={`Remove photo ${index + 1}`}
                  className="absolute top-1 right-1 grid size-9 place-items-center rounded-pill bg-void/80 text-white backdrop-blur transition-colors hover:bg-void"
                >
                  <X className="size-4" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        )}
        {!full && (
          <button
            type="button"
            disabled={disabled || busy}
            onClick={() => input.current?.click()}
            aria-describedby={`${id}-label${message ? ` ${id}-note` : ''}`}
            className="flex min-h-24 flex-col items-center justify-center gap-2 rounded-control text-center transition-colors hover:text-accent-ink disabled:opacity-60"
          >
            {busy ? (
              <LoaderCircle className="size-6 animate-spin text-accent-ink" aria-hidden />
            ) : (
              <ImagePlus className="size-6 text-accent-ink" aria-hidden />
            )}
            <span className="font-medium type-body">{busy ? 'Preparing photos…' : 'Add photos'}</span>
            <span className="text-muted type-small">
              <span className="hidden sm:inline">Drop them here, or click to choose. </span>
              JPG, PNG or WebP. {photos.length}/{max} added.
            </span>
          </button>
        )}
        <input
          ref={input}
          type="file"
          accept={ACCEPT}
          multiple
          hidden
          onChange={(event) => {
            void add([...(event.target.files ?? [])]);
            event.target.value = '';
          }}
        />
      </div>
      {message && (
        <p
          id={`${id}-note`}
          role="alert"
          className={cn('type-small', error ? 'text-danger-ink' : 'text-warn-ink')}
        >
          {message}
        </p>
      )}
    </div>
  );
}

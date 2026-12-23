'use client';

import {
  closestCenter,
  DndContext,
  type DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  arrayMove,
  rectSortingStrategy,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, ImagePlus, LoaderCircle, Star, Trash2 } from 'lucide-react';
import Image from 'next/image';
import { useId, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { controlClasses } from '@/components/ui/field';
import { shrinkImage } from '@/lib/shrink-image';
import { cn } from '@/lib/utils';

export type MediaItem = {
  id: string;
  url: string;
  cloudinaryId: string;
  alt: string;
  width: number;
  height: number;
};
type Upload = { key: string; name: string; error?: string };

const MAX_PICTURES = 20;

async function measure(blob: Blob) {
  try {
    const bitmap = await createImageBitmap(blob);
    const size = { width: bitmap.width, height: bitmap.height };
    bitmap.close();
    return size;
  } catch {
    return null;
  }
}

/** Uploads one picture, shrunk first so it is quick on 4G. */
export async function upload(
  file: File,
  folder: string,
): Promise<{ ok: true; item: Omit<MediaItem, 'id' | 'alt'> } | { ok: false; message: string }> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type))
    return { ok: false, message: 'Use a JPG, PNG or WebP picture.' };
  const small = await shrinkImage(file, { maxSide: 2000, quality: 0.88, minBytes: 600_000 });
  const size = await measure(small);
  if (!size) return { ok: false, message: 'This picture could not be read.' };
  const body = new FormData();
  body.set('file', small, file.name);
  body.set('folder', folder);
  body.set('width', String(size.width));
  body.set('height', String(size.height));
  try {
    const response = await fetch('/admin/upload', { method: 'POST', body });
    const result = (await response.json()) as {
      ok: boolean;
      message?: string;
      url: string;
      cloudinaryId: string | null;
      width: number;
      height: number;
    };
    if (!result.ok) return { ok: false, message: result.message ?? 'The upload failed.' };
    return {
      ok: true,
      item: {
        url: result.url,
        cloudinaryId: result.cloudinaryId ?? '',
        width: result.width,
        height: result.height,
      },
    };
  } catch {
    return { ok: false, message: 'The upload failed. Check your connection.' };
  }
}

const altFromName = (name: string, fallback: string) => {
  const words = name
    .replace(/\.[a-z0-9]+$/i, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\b(img|dsc|image|photo)\s*\d+\b/gi, '')
    .trim();
  return words && !/^\d+$/.test(words) ? words.charAt(0).toUpperCase() + words.slice(1) : fallback;
};

function Tile({
  item,
  index,
  errors,
  onAlt,
  onCover,
  onRemove,
}: {
  item: MediaItem;
  index: number;
  errors?: { alt?: string };
  onAlt: (alt: string) => void;
  onCover: () => void;
  onRemove: () => void;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({ id: item.id });
  const altId = useId();
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        'grid gap-2 rounded-card border border-line bg-raised p-2',
        isDragging && 'z-10 border-neon shadow-glow-sm',
        index === 0 && 'border-neon/50',
      )}
    >
      <div className="relative aspect-square overflow-hidden rounded-control bg-surface">
        <Image
          src={item.url}
          alt=""
          fill
          sizes="(min-width: 1024px) 180px, 45vw"
          className="object-contain"
        />
        {index === 0 && (
          <span className="absolute top-2 left-2 rounded-pill bg-neon px-2 py-0.5 font-medium type-mono-label text-void">
            Cover
          </span>
        )}
        <button
          type="button"
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          aria-label={`Move picture ${index + 1}. Use the arrow keys after pressing space.`}
          className="absolute top-2 right-2 grid size-9 cursor-grab touch-none place-items-center rounded-control bg-void/70 text-fg hover:bg-void active:cursor-grabbing"
        >
          <GripVertical aria-hidden className="size-4" />
        </button>
      </div>
      <label htmlFor={altId} className="sr-only">
        Picture {index + 1} description
      </label>
      <input
        id={altId}
        value={item.alt}
        onChange={(event) => onAlt(event.target.value)}
        placeholder="What it shows"
        maxLength={160}
        aria-invalid={errors?.alt ? true : undefined}
        className={cn(controlClasses, 'h-9 px-2 type-small')}
      />
      {errors?.alt && <p className="text-danger-ink type-small">{errors.alt}</p>}
      <div className="flex gap-1">
        {index > 0 && (
          <Button variant="ghost" size="sm" onClick={onCover} className="flex-1 px-2">
            <Star aria-hidden className="size-4" /> Cover
          </Button>
        )}
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={onRemove}
          aria-label={`Remove picture ${index + 1}`}
          className="ml-auto"
        >
          <Trash2 aria-hidden />
        </Button>
      </div>
    </li>
  );
}

export function MediaManager({
  value,
  onChange,
  name,
  errors,
  folder = 'products',
}: {
  value: MediaItem[];
  onChange: (items: MediaItem[]) => void;
  /** Used to suggest a description for new pictures. */
  name: string;
  errors?: { message?: string; items?: ({ alt?: string } | undefined)[] };
  folder?: string;
}) {
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [dragging, setDragging] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const latest = useRef(value);
  latest.current = value;
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const addFiles = async (files: File[]) => {
    const room = MAX_PICTURES - latest.current.length;
    const chosen = files.slice(0, Math.max(0, room));
    const jobs = chosen.map((file) => ({ key: crypto.randomUUID(), name: file.name, file }));
    setUploads((current) => [
      ...current,
      ...jobs.map(({ key, name: fileName }) => ({ key, name: fileName })),
    ]);
    if (files.length > chosen.length)
      setUploads((current) => [
        ...current,
        {
          key: crypto.randomUUID(),
          name: `${files.length - chosen.length} more`,
          error: `Twenty pictures at most.`,
        },
      ]);
    // Two at a time: quick, without choking a phone's connection.
    const queue = [...jobs];
    const worker = async () => {
      for (let job = queue.shift(); job; job = queue.shift()) {
        const result = await upload(job.file, folder);
        if (result.ok) {
          const count = latest.current.length;
          onChange([
            ...latest.current,
            {
              ...result.item,
              id: crypto.randomUUID(),
              alt: altFromName(job.name, count ? `${name} – view ${count + 1}` : name),
            },
          ]);
          setUploads((current) => current.filter((item) => item.key !== job.key));
        } else
          setUploads((current) =>
            current.map((item) => (item.key === job.key ? { ...item, error: result.message } : item)),
          );
      }
    };
    await Promise.all([worker(), worker()]);
  };

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const from = value.findIndex((item) => item.id === active.id);
    const to = value.findIndex((item) => item.id === over.id);
    onChange(arrayMove(value, from, to));
  };

  return (
    <div className="grid gap-3">
      <div
        onDragOver={(event) => {
          if (event.dataTransfer.types.includes('Files')) {
            event.preventDefault();
            setDragging(true);
          }
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          void addFiles([...event.dataTransfer.files]);
        }}
        className={cn(
          'grid justify-items-center gap-2 rounded-card border-2 border-dashed p-6 text-center transition-colors duration-fast',
          dragging ? 'border-neon bg-neon/5' : 'border-line-strong',
          errors?.message && 'border-danger-ink/60',
        )}
      >
        <ImagePlus aria-hidden className="size-8 text-muted" />
        <p className="type-small">
          Drop pictures here, or{' '}
          <button
            type="button"
            onClick={() => input.current?.click()}
            className="font-medium text-accent-ink underline underline-offset-4"
          >
            choose files
          </button>
        </p>
        <p className="text-muted type-small">
          JPG, PNG or WebP, up to 20. The first picture is the cover. Drag to reorder.
        </p>
        <input
          ref={input}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={(event) => {
            void addFiles([...(event.target.files ?? [])]);
            event.target.value = '';
          }}
        />
      </div>
      {errors?.message && (
        <p role="alert" className="text-danger-ink type-small">
          {errors.message}
        </p>
      )}
      {uploads.length > 0 && (
        <ul className="grid gap-1" aria-live="polite">
          {uploads.map((item) => (
            <li
              key={item.key}
              className={cn(
                'flex items-center gap-2 type-small',
                item.error ? 'text-danger-ink' : 'text-muted',
              )}
            >
              {!item.error && <LoaderCircle aria-hidden className="size-4 animate-spin" />}
              <span className="truncate">{item.name}</span>
              {item.error ? (
                <>
                  <span>: {item.error}</span>
                  <button
                    type="button"
                    className="ml-auto underline"
                    onClick={() =>
                      setUploads((current) => current.filter((upload) => upload.key !== item.key))
                    }
                  >
                    Dismiss
                  </button>
                </>
              ) : (
                <span>Uploading…</span>
              )}
            </li>
          ))}
        </ul>
      )}
      {value.length > 0 && (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={value.map((item) => item.id)} strategy={rectSortingStrategy}>
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {value.map((item, index) => (
                <Tile
                  key={item.id}
                  item={item}
                  index={index}
                  errors={errors?.items?.[index]}
                  onAlt={(alt) =>
                    onChange(value.map((current) => (current.id === item.id ? { ...current, alt } : current)))
                  }
                  onCover={() => onChange(arrayMove(value, index, 0))}
                  onRemove={() => onChange(value.filter((current) => current.id !== item.id))}
                />
              ))}
            </ul>
          </SortableContext>
        </DndContext>
      )}
    </div>
  );
}

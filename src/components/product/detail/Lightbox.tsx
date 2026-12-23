'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import Image from 'next/image';
import { type PointerEvent as ReactPointerEvent, useRef, useState } from 'react';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import type { GalleryImage } from './Gallery';

/** Full-screen pictures with pinch and tap zoom. Loaded on first open by Gallery. */
export default function Lightbox({
  images,
  start,
  name,
  onClose,
}: {
  images: GalleryImage[];
  start: number;
  name: string;
  onClose: (index: number) => void;
}) {
  const [index, setIndex] = useState(start);
  const image = images[index]!;
  const go = (step: number) => setIndex((current) => (current + step + images.length) % images.length);

  return (
    <Dialog open onOpenChange={(open) => !open && onClose(index)}>
      <DialogContent
        title={name}
        description={`Picture ${index + 1} of ${images.length}. Pinch, or tap the picture, to zoom.`}
        className="surface-dark flex h-full w-full max-w-none flex-col gap-4 border-0 bg-void/95 p-4 sm:p-6"
        onKeyDown={(event) => {
          if (event.key === 'ArrowRight') go(1);
          if (event.key === 'ArrowLeft') go(-1);
        }}
      >
        <PinchZoom key={image.url} image={image} onSwipe={go} />
        {images.length > 1 && (
          <div className="flex items-center justify-center gap-4">
            <button
              type="button"
              onClick={() => go(-1)}
              aria-label="Previous picture"
              className="grid size-12 place-items-center rounded-pill border border-line-strong text-white hover:border-neon"
            >
              <ChevronLeft className="size-5" aria-hidden />
            </button>
            <p className="font-mono text-sm text-white tabular-nums" aria-live="polite">
              {index + 1} / {images.length}
            </p>
            <button
              type="button"
              onClick={() => go(1)}
              aria-label="Next picture"
              className="grid size-12 place-items-center rounded-pill border border-line-strong text-white hover:border-neon"
            >
              <ChevronRight className="size-5" aria-hidden />
            </button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

type View = { scale: number; x: number; y: number };

/** Two fingers pinch, one finger pans when zoomed or swipes when not, a tap toggles 2.5×. */
function PinchZoom({ image, onSwipe }: { image: GalleryImage; onSwipe: (step: number) => void }) {
  const [view, setView] = useState<View>({ scale: 1, x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{
    distance: number;
    scale: number;
    startX: number;
    startY: number;
    view: View;
    moved: boolean;
  } | null>(null);

  const distance = () => {
    const [a, b] = [...pointers.current.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  };

  const down = (event: ReactPointerEvent) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    gesture.current = {
      distance: distance(),
      scale: view.scale,
      startX: event.clientX,
      startY: event.clientY,
      view,
      moved: false,
    };
    setDragging(true);
  };

  const move = (event: ReactPointerEvent) => {
    if (!pointers.current.has(event.pointerId) || !gesture.current) return;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const g = gesture.current;
    const dx = event.clientX - g.startX;
    const dy = event.clientY - g.startY;
    if (Math.abs(dx) + Math.abs(dy) > 6) g.moved = true;
    if (pointers.current.size === 2 && g.distance) {
      const scale = Math.min(4, Math.max(1, (g.scale * distance()) / g.distance));
      setView((current) => ({ ...current, scale }));
    } else if (pointers.current.size === 1 && g.view.scale > 1) {
      setView({ scale: g.view.scale, x: g.view.x + dx, y: g.view.y + dy });
    }
  };

  const up = (event: ReactPointerEvent) => {
    const g = gesture.current;
    const wasPinch = pointers.current.size === 2;
    pointers.current.delete(event.pointerId);
    if (pointers.current.size === 0) setDragging(false);
    if (!g || wasPinch) {
      if (pointers.current.size === 0 && view.scale <= 1.05) setView({ scale: 1, x: 0, y: 0 });
      return;
    }
    const dx = event.clientX - g.startX;
    if (!g.moved) setView(view.scale > 1 ? { scale: 1, x: 0, y: 0 } : { scale: 2.5, x: 0, y: 0 });
    else if (g.view.scale === 1 && Math.abs(dx) > 60) onSwipe(dx < 0 ? 1 : -1);
    gesture.current = null;
  };

  return (
    <div
      className="relative grow touch-none overflow-hidden select-none"
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
    >
      <div
        className={cn('absolute inset-0', view.scale > 1 ? 'cursor-grab' : 'cursor-zoom-in')}
        style={{
          transform: `translate3d(${view.x}px, ${view.y}px, 0) scale(${view.scale})`,
          transition: dragging ? 'none' : 'transform 250ms var(--ease-out-expo)',
        }}
      >
        <Image
          src={image.url}
          alt={image.alt}
          fill
          sizes="100vw"
          className="object-contain"
          draggable={false}
        />
      </div>
    </div>
  );
}

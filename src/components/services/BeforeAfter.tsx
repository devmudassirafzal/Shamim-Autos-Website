'use client';

import { MoveHorizontal } from 'lucide-react';
import Image from 'next/image';
import { type PointerEvent, useRef, useState } from 'react';

type Props = { title: string; before: string; after: string; sizes: string };

/** Drag the handle, or use the arrow keys, to wipe between the before and after photos. */
export function BeforeAfter({ title, before, after, sizes }: Props) {
  const [split, setSplit] = useState(50);
  const frame = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);

  const moveTo = (clientX: number) => {
    const box = frame.current?.getBoundingClientRect();
    if (!box) return;
    setSplit(Math.min(100, Math.max(0, ((clientX - box.left) / box.width) * 100)));
  };
  const down = (event: PointerEvent) => {
    dragging.current = true;
    event.currentTarget.setPointerCapture(event.pointerId);
    moveTo(event.clientX);
  };

  return (
    <figure className="grid gap-3">
      <div
        ref={frame}
        onPointerDown={down}
        onPointerMove={(event) => dragging.current && moveTo(event.clientX)}
        onPointerUp={() => (dragging.current = false)}
        onPointerCancel={() => (dragging.current = false)}
        className="relative aspect-video cursor-ew-resize touch-pan-y overflow-hidden rounded-card border border-line bg-raised select-none"
      >
        <Image
          src={after}
          alt={`${title}, after`}
          fill
          sizes={sizes}
          className="object-cover"
          draggable={false}
        />
        {/* The before photo is clipped from the right; clip-path keeps it to compositing, no layout. */}
        <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}>
          <Image
            src={before}
            alt={`${title}, before`}
            fill
            sizes={sizes}
            className="object-cover"
            draggable={false}
          />
        </div>
        <span className="absolute top-3 left-3 rounded-pill bg-void/75 px-3 py-1 type-mono-label text-white backdrop-blur">
          Before
        </span>
        <span className="absolute top-3 right-3 rounded-pill bg-neon px-3 py-1 type-mono-label text-void">
          After
        </span>
        <input
          type="range"
          min={0}
          max={100}
          step={1}
          value={Math.round(split)}
          onChange={(event) => setSplit(Number(event.target.value))}
          aria-label={`Compare before and after: ${title}`}
          aria-valuetext={`${Math.round(split)}% before`}
          className="peer absolute inset-0 size-full cursor-ew-resize opacity-0"
          onPointerDown={(event) => event.preventDefault()}
        />
        {/* Moves with transform only: a percentage of its own width, which is the frame's width. */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 peer-focus-visible:[&>[data-knob]]:ring-2 peer-focus-visible:[&>[data-knob]]:ring-fg"
          style={{ transform: `translateX(${split}%)` }}
        >
          <span className="absolute inset-y-0 left-0 w-0.5 -translate-x-1/2 bg-neon shadow-glow-sm" />
          <span
            data-knob
            className="absolute top-1/2 left-0 grid size-11 -translate-1/2 place-items-center rounded-pill border-2 border-neon bg-void text-neon shadow-glow-md"
          >
            <MoveHorizontal className="size-5" />
          </span>
        </div>
      </div>
      <figcaption className="font-medium type-body">{title}</figcaption>
    </figure>
  );
}

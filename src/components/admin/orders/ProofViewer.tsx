'use client';

import { Minus, Plus, RotateCw } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { DialogContent } from '@/components/ui/dialog';

const STEPS = [1, 1.5, 2, 3, 4];

/** The payment screenshot, large, with zoom and turn. Loaded only when staff open it. */
export default function ProofViewer({ src, label }: { src: string; label: string }) {
  const [step, setStep] = useState(0);
  const [turn, setTurn] = useState(0);
  const zoom = STEPS[step]!;

  return (
    <DialogContent title={label} className="max-w-4xl gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          variant="secondary"
          aria-label="Zoom out"
          disabled={step === 0}
          onClick={() => setStep(step - 1)}
        >
          <Minus aria-hidden className="size-4" />
        </Button>
        <span className="w-14 text-center tabular-nums type-small" aria-live="polite">
          {Math.round(zoom * 100)}%
        </span>
        <Button
          size="sm"
          variant="secondary"
          aria-label="Zoom in"
          disabled={step === STEPS.length - 1}
          onClick={() => setStep(step + 1)}
        >
          <Plus aria-hidden className="size-4" />
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setTurn((turn + 90) % 360)}>
          <RotateCw aria-hidden className="size-4" /> Turn
        </Button>
        <a
          href={src}
          target="_blank"
          rel="noopener"
          className="ml-auto text-accent-ink underline underline-offset-4 type-small"
        >
          Open full size
        </a>
      </div>
      <div
        tabIndex={0}
        role="region"
        aria-label="Screenshot, scroll to move around"
        className="relative max-h-[70dvh] overflow-auto rounded-card border border-line bg-carbon outline-none focus-visible:border-accent-ink"
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- a private file streamed to staff, not optimisable */}
        <img
          src={src}
          alt={label}
          className="mx-auto block max-w-none origin-top transition-transform duration-fast motion-reduce:transition-none"
          style={{ width: `${zoom * 100}%`, transform: turn ? `rotate(${turn}deg)` : undefined }}
        />
      </div>
    </DialogContent>
  );
}

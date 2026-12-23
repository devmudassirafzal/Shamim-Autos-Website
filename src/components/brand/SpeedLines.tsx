import { cn } from '@/lib/utils';

const LINES = [
  { top: '12%', left: '-6%', width: '48%', height: 14, opacity: 0.22 },
  { top: '22%', left: '-4%', width: '34%', height: 4, opacity: 0.18 },
  { top: '74%', left: '62%', width: '46%', height: 14, opacity: 0.18 },
  { top: '84%', left: '72%', width: '32%', height: 4, opacity: 0.14 },
];

/** The logo's forward-leaning green strokes, as a quiet background. Parent needs `relative overflow-hidden`. */
export function SpeedLines({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn('pointer-events-none absolute inset-0 -z-10 overflow-hidden', className)}>
      {LINES.map((line) => (
        <span
          key={line.top}
          className="absolute block -rotate-[20deg] bg-linear-to-r from-transparent via-neon to-transparent"
          style={line}
        />
      ))}
    </div>
  );
}

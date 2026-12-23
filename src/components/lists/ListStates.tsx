import type { LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/states';

export function ListEmpty({ Icon, title, text }: { Icon: LucideIcon; title: string; text: string }) {
  return (
    <div className="grid justify-items-center gap-4 rounded-card border border-line bg-surface texture-grid px-6 py-16 text-center">
      <span className="grid size-16 place-items-center rounded-pill border border-line-strong bg-raised text-accent-ink">
        <Icon className="size-7" aria-hidden />
      </span>
      <h2 className="type-h3">{title}</h2>
      <p className="max-w-md text-muted type-body">{text}</p>
      <Button asChild>
        <Link href="/shop">Browse the shop</Link>
      </Button>
    </div>
  );
}

export function ListLoading() {
  return (
    <div role="status" aria-label="Loading" className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
      {Array.from({ length: 4 }, (_, index) => (
        <Skeleton key={index} className="aspect-[3/4]" />
      ))}
    </div>
  );
}

export function ListFailed() {
  return (
    <p role="alert" className="rounded-card border border-line bg-surface p-6 text-danger-ink">
      We couldn’t load your products. Check your connection and refresh the page.
    </p>
  );
}

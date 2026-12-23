import Image from 'next/image';
import Link from 'next/link';
import { site } from '@/config/site';
import { cn } from '@/lib/utils';

/** Only place this on dark surfaces: the cut-out has no outline of its own. */
export function Logo({
  className,
  sizes = '160px',
  lazy = false,
}: {
  className?: string;
  sizes?: string;
  /** For logos below the fold (footer), so they don't compete with the page's main content. */
  lazy?: boolean;
}) {
  return (
    <Link href="/" aria-label={`${site.name}, home`} className={cn('block shrink-0', className)}>
      <Image
        src="/brand/logo-full.png"
        alt=""
        width={1564}
        height={430}
        sizes={sizes}
        loading={lazy ? 'lazy' : 'eager'}
        className="h-auto w-full"
      />
    </Link>
  );
}

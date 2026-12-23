'use client';

import { House, LayoutGrid, Search, ShoppingCart, User } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { CartCount } from './CartLink';

const ITEMS = [
  { label: 'Home', href: '/', Icon: House },
  { label: 'Shop', href: '/shop', Icon: LayoutGrid },
  { label: 'Search', href: '/search', Icon: Search },
  { label: 'Cart', href: '/cart', Icon: ShoppingCart },
  { label: 'Account', href: '/account', Icon: User },
];

export function BottomNav() {
  const pathname = usePathname();
  // Product pages show their own sticky add-to-cart bar in this place; checkout keeps to one task.
  if (pathname.startsWith('/product/') || pathname === '/checkout') return null;
  const active = ITEMS.findIndex(({ href }) =>
    href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`),
  );

  return (
    <nav
      aria-label="Quick links"
      className="surface-dark fixed inset-x-0 bottom-0 z-header border-t border-line !bg-carbon/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-lg lg:hidden"
    >
      <span
        aria-hidden
        className={cn(
          'absolute top-0 left-0 flex w-1/5 justify-center transition-[transform,opacity] duration-slow ease-out-expo',
          active < 0 && 'opacity-0',
        )}
        style={{ transform: `translateX(${Math.max(active, 0) * 100}%)` }}
      >
        <span className="-mt-px h-0.5 w-10 bg-neon shadow-glow-md" />
      </span>
      <ul className="grid h-(--mobile-nav-height) grid-cols-5">
        {ITEMS.map(({ label, href, Icon }, index) => (
          <li key={href}>
            <Link
              href={href}
              aria-current={index === active ? 'page' : undefined}
              className={cn(
                'flex h-full flex-col items-center justify-center gap-1 text-[0.6875rem] font-medium transition-colors duration-base focus-visible:-outline-offset-2',
                index === active ? 'text-neon' : 'text-muted',
              )}
            >
              <span className="relative" data-cart-icon={href === '/cart' ? true : undefined}>
                <Icon className="size-5" aria-hidden />
                {href === '/cart' && (
                  <span className="absolute -top-1 -right-1">
                    <CartCount />
                  </span>
                )}
              </span>
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

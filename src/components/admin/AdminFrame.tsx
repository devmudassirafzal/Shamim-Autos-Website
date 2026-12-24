'use client';

import {
  BadgeCheck,
  Boxes,
  CalendarClock,
  CarFront,
  ChartColumn,
  ChevronsLeft,
  ChevronsRight,
  CreditCard,
  Eraser,
  FileQuestion,
  FileSpreadsheet,
  FolderTree,
  History,
  LayoutDashboard,
  LayoutTemplate,
  Menu,
  MessageSquareText,
  Package,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Tags,
  TicketPercent,
  Truck,
  UserCog,
  Users,
} from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { type ReactNode, useState, type CSSProperties } from 'react';
import { type AdminIcon, type AdminLink, NAV_COOKIE } from '@/config/admin-nav';
import { Button } from '@/components/ui/button';
import { Dialog, SheetContent } from '@/components/ui/dialog';
import { Tooltip } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { SessionTimer } from './SessionTimer';

const ICONS: Record<AdminIcon, typeof Package> = {
  dashboard: LayoutDashboard,
  orders: ShoppingBag,
  payments: BadgeCheck,
  bookings: CalendarClock,
  quotes: FileQuestion,
  customers: Users,
  coupons: TicketPercent,
  shipping: Truck,
  'payment-settings': CreditCard,
  content: LayoutTemplate,
  reports: ChartColumn,
  staff: UserCog,
  settings: Settings,
  products: Package,
  import: FileSpreadsheet,
  categories: FolderTree,
  brands: Tags,
  vehicles: CarFront,
  inventory: Boxes,
  reviews: MessageSquareText,
  activity: History,
  security: ShieldCheck,
  demo: Eraser,
};

type Group = { title: string; links: AdminLink[] };

/** The link for the current page: the longest address the path starts with. */
function currentHref(path: string, groups: Group[]) {
  const hrefs = groups.flatMap((group) => group.links.map((link) => link.href));
  return hrefs
    .filter((href) => path === href || (href !== '/admin' && path.startsWith(`${href}/`)))
    .sort((a, b) => b.length - a.length)[0];
}

function NavLinks({
  groups,
  collapsed,
  onPick,
}: {
  groups: Group[];
  collapsed: boolean;
  onPick?: () => void;
}) {
  const active = currentHref(usePathname(), groups);
  return (
    <nav aria-label="Admin" className="grid gap-6">
      {groups.map((group) => (
        <div key={group.title} className="grid gap-1">
          <p className={cn('px-3 pb-1 type-mono-label text-muted', collapsed && 'sr-only')}>{group.title}</p>
          {group.links.map((link) => {
            const Icon = ICONS[link.icon];
            const current = link.href === active;
            const item = (
              <Link
                href={link.href}
                onClick={onPick}
                aria-current={current ? 'page' : undefined}
                aria-label={collapsed ? link.label : undefined}
                className={cn(
                  'relative flex h-11 items-center gap-3 rounded-control px-3 font-medium text-muted transition-colors duration-fast type-small hover:bg-hover hover:text-fg',
                  current && 'bg-hover text-fg',
                  collapsed && 'justify-center px-0',
                )}
              >
                {current && (
                  <span
                    aria-hidden
                    className="absolute inset-y-2 left-0 w-1 rounded-pill bg-neon shadow-glow-sm"
                  />
                )}
                <Icon aria-hidden className={cn('size-5 shrink-0', current && 'text-neon')} />
                {!collapsed && <span className="truncate">{link.label}</span>}
              </Link>
            );
            return collapsed ? (
              <Tooltip key={link.href} content={link.label}>
                {item}
              </Tooltip>
            ) : (
              <div key={link.href}>{item}</div>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

const Brand = ({ small }: { small?: boolean }) => (
  <Link href="/admin" aria-label="Admin dashboard" className="flex items-center gap-3">
    {small ? (
      <span className="grid size-10 place-items-center rounded-control border border-neon/40 font-display font-black text-neon italic type-h4">
        SA
      </span>
    ) : (
      <>
        <Image
          src="/brand/logo-full.png"
          alt=""
          width={1564}
          height={430}
          sizes="120px"
          className="h-auto w-[120px]"
        />
        <span className="rounded-pill border border-line-strong px-2 type-mono-label text-muted">Admin</span>
      </>
    )}
  </Link>
);

/**
 * The admin's frame: a sidebar that folds to icons on large screens and slides in on phones, and the top bar.
 * The folded state is kept in a cookie, so the server draws it right on the first load.
 */
export function AdminFrame({
  groups,
  collapsed: startCollapsed,
  topBar,
  idleMinutes,
  children,
}: {
  groups: Group[];
  collapsed: boolean;
  topBar: ReactNode;
  idleMinutes: number;
  children: ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(startCollapsed);
  const [open, setOpen] = useState(false);

  const toggle = () => {
    const next = !collapsed;
    setCollapsed(next);
    document.cookie = `${NAV_COOKIE}=${next ? 'collapsed' : 'open'}; path=/admin; max-age=31536000; samesite=lax`;
  };

  return (
    <div
      style={{ '--admin-sidebar': collapsed ? '76px' : '256px' } as CSSProperties}
      className={cn(
        'min-h-dvh lg:grid lg:transition-[grid-template-columns] lg:duration-base',
        collapsed ? 'lg:grid-cols-[76px_1fr]' : 'lg:grid-cols-[256px_1fr]',
      )}
    >
      <a
        href="#admin-content"
        className="sr-only z-tooltip rounded-pill bg-neon px-6 py-3 font-bold text-void focus:not-sr-only focus:fixed focus:top-4 focus:left-4"
      >
        Skip to content
      </a>
      <aside className="sticky top-0 hidden h-dvh flex-col gap-6 overflow-y-auto border-r border-line bg-carbon p-3 lg:flex">
        <div className={cn('flex h-14 items-center px-2', collapsed && 'justify-center px-0')}>
          <Brand small={collapsed} />
        </div>
        <NavLinks groups={groups} collapsed={collapsed} />
        <Button
          variant="ghost"
          size="sm"
          onClick={toggle}
          className={cn('mt-auto justify-start text-muted', collapsed && 'justify-center px-0')}
          aria-label={collapsed ? 'Show menu names' : 'Fold the menu to icons'}
        >
          {collapsed ? <ChevronsRight aria-hidden /> : <ChevronsLeft aria-hidden />}
          {!collapsed && 'Fold menu'}
        </Button>
      </aside>

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-header flex h-16 items-center gap-2 border-b border-line bg-void/90 px-3 backdrop-blur-md sm:gap-3 sm:px-6">
          <Dialog open={open} onOpenChange={setOpen}>
            <Button
              variant="ghost"
              size="icon-sm"
              className="lg:hidden"
              aria-label="Open the admin menu"
              onClick={() => setOpen(true)}
            >
              <Menu aria-hidden />
            </Button>
            <SheetContent side="left" title="Admin menu" className="max-w-xs bg-carbon">
              <NavLinks groups={groups} collapsed={false} onPick={() => setOpen(false)} />
            </SheetContent>
          </Dialog>
          <div className="lg:hidden">
            <Brand small />
          </div>
          {topBar}
        </header>
        <main
          id="admin-content"
          tabIndex={-1}
          className="min-w-0 flex-1 p-3 pb-16 outline-none sm:p-6 lg:p-8"
        >
          {children}
        </main>
      </div>
      <SessionTimer idleMinutes={idleMinutes} />
    </div>
  );
}

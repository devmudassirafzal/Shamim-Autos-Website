'use client';

import { Bell, ChevronDown, KeyRound, LogOut, Search, ShieldCheck, Store } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { DropdownMenu, Popover } from 'radix-ui';
import { useState, useTransition } from 'react';
import { adminSignOutAction } from '@/actions/admin-auth';
import { markNotificationsReadAction } from '@/actions/admin-notifications';
import { Button } from '@/components/ui/button';
import { controlClasses } from '@/components/ui/field';
import { cn } from '@/lib/utils';
import { timeAgo } from '@/lib/admin-format';

export function AdminSearch({ defaultValue = '' }: { defaultValue?: string }) {
  return (
    <form action="/admin/search" role="search" className="relative min-w-0 flex-1 sm:max-w-md">
      <label htmlFor="admin-search" className="sr-only">
        Search the admin
      </label>
      <Search
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted"
      />
      <input
        id="admin-search"
        name="q"
        type="search"
        defaultValue={defaultValue}
        placeholder="Search orders, customers, products"
        className={cn(controlClasses, 'h-10 pr-3 pl-9 type-small')}
      />
    </form>
  );
}

type Notice = {
  id: string;
  title: string;
  body: string | null;
  href: string | null;
  readAt: Date | null;
  createdAt: Date;
};

export function NotificationBell({ items, unread }: { items: Notice[]; unread: number }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={unread ? `Alerts, ${unread} new` : 'Alerts'}
          className="relative"
        >
          <Bell aria-hidden />
          {unread > 0 && (
            <span className="absolute top-1.5 right-1.5 grid min-w-5 place-items-center rounded-pill bg-neon px-1 text-[11px] leading-5 font-bold text-void">
              {unread > 99 ? '99+' : unread}
            </span>
          )}
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={8}
          className="z-popover grid w-[min(360px,calc(100vw-24px))] gap-2 rounded-card border border-line-strong bg-raised p-3 text-fg shadow-overlay data-[state=open]:animate-pop-in"
        >
          <div className="flex items-center justify-between gap-3 px-1">
            <p className="font-display font-bold">Alerts</p>
            {unread > 0 && (
              <Button
                variant="ghost"
                size="sm"
                loading={pending}
                onClick={() =>
                  start(async () => {
                    await markNotificationsReadAction();
                    router.refresh();
                  })
                }
              >
                Mark all read
              </Button>
            )}
          </div>
          {items.length ? (
            <ul className="grid gap-1">
              {items.map((item) => {
                const body = (
                  <>
                    <span className="flex items-center gap-2 font-medium type-small">
                      {!item.readAt && (
                        <span aria-label="New" className="size-2 shrink-0 rounded-pill bg-neon" />
                      )}
                      {item.title}
                    </span>
                    {item.body && <span className="block truncate text-muted type-small">{item.body}</span>}
                    <span className="block type-mono-label text-muted">{timeAgo(item.createdAt)}</span>
                  </>
                );
                return (
                  <li key={item.id}>
                    {item.href ? (
                      <Link
                        href={item.href}
                        onClick={() => setOpen(false)}
                        className="block rounded-control p-2 hover:bg-hover"
                      >
                        {body}
                      </Link>
                    ) : (
                      <div className="p-2">{body}</div>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="p-2 text-muted type-small">
              No alerts yet. New orders, payments and bookings show here.
            </p>
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

export function ProfileMenu({ name, role, canSecure }: { name: string; role: string; canSecure: boolean }) {
  const item =
    'flex h-10 cursor-pointer items-center gap-2 rounded-control px-3 type-small outline-none data-[highlighted]:bg-hover [&_svg]:size-4 [&_svg]:text-muted';
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <Button variant="ghost" size="sm" className="gap-2 px-2" aria-label={`Account menu for ${name}`}>
          <span
            aria-hidden
            className="grid size-8 place-items-center rounded-pill border border-neon/50 bg-carbon font-display font-bold text-neon"
          >
            {name.slice(0, 1).toUpperCase()}
          </span>
          <span className="hidden max-w-32 truncate text-left type-small md:block">{name}</span>
          <ChevronDown aria-hidden className="hidden md:block" />
        </Button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={8}
          className="z-popover grid min-w-56 gap-1 rounded-card border border-line-strong bg-raised p-2 text-fg shadow-overlay"
        >
          <div className="px-3 py-2">
            <p className="font-medium type-small">{name}</p>
            <p className="type-mono-label text-muted">{role}</p>
          </div>
          <DropdownMenu.Separator className="my-1 h-px bg-line" />
          <DropdownMenu.Item asChild className={item}>
            <a href="/" target="_blank" rel="noopener">
              <Store aria-hidden /> View the shop
            </a>
          </DropdownMenu.Item>
          <DropdownMenu.Item asChild className={item}>
            <Link href="/admin/account">
              <KeyRound aria-hidden /> My account
            </Link>
          </DropdownMenu.Item>
          {canSecure && (
            <DropdownMenu.Item asChild className={item}>
              <Link href="/admin/security">
                <ShieldCheck aria-hidden /> Sign-in security
              </Link>
            </DropdownMenu.Item>
          )}
          <DropdownMenu.Item className={item} onSelect={() => void adminSignOutAction()}>
            <LogOut aria-hidden /> Sign out
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

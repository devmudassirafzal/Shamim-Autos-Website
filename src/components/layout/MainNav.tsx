'use client';

import { ArrowRight, ChevronDown } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { NavigationMenu as Menu } from 'radix-ui';
import { categoryHref, DEPARTMENTS } from '@/config/categories';
import { MAIN_LINKS } from '@/config/navigation';
import { cn } from '@/lib/utils';
import { categoryIcon } from './category-icons';

const item =
  'relative flex h-11 items-center gap-1 px-3 font-display text-[0.9375rem] font-semibold text-fg transition-colors duration-fast after:absolute after:inset-x-3 after:bottom-1 after:h-0.5 after:origin-left after:scale-x-0 after:bg-neon after:transition-transform after:duration-base after:ease-out-expo hover:after:scale-x-100 xl:px-4 xl:after:inset-x-4';

export function MainNav() {
  const pathname = usePathname();
  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    // Radix wraps the list in a positioned div. Making it static lets the panel span the whole header.
    <Menu.Root aria-label="Main" delayDuration={80} className="max-lg:hidden [&>div]:!static">
      <Menu.List className="flex items-center">
        <Menu.Item>
          <Menu.Trigger
            className={cn(
              item,
              'group data-[state=open]:text-neon',
              isActive('/shop') && 'after:scale-x-100',
            )}
          >
            Shop
            <ChevronDown
              aria-hidden
              className="size-4 transition-transform duration-base group-data-[state=open]:rotate-180"
            />
          </Menu.Trigger>
          <Menu.Content className="absolute inset-x-0 top-full pt-1 data-[state=closed]:animate-fade-out data-[state=open]:animate-pop-in">
            <div className="container-page">
              <div className="grid max-h-[calc(100dvh-120px)] grid-cols-[3fr_2fr] overflow-y-auto rounded-card border border-line-strong bg-carbon texture-carbon shadow-overlay">
                {DEPARTMENTS.map((department) => {
                  const isParts = department.type === 'PARTS';
                  return (
                    <div key={department.slug} className="p-6 not-first:border-l not-first:border-line">
                      <Menu.Link asChild>
                        <Link
                          href={categoryHref(department.slug)}
                          className="group mb-4 flex items-center justify-between"
                        >
                          <span>
                            <span className="block type-mono-label text-neon">{department.tagline}</span>
                            <span className="type-h3">{department.name}</span>
                          </span>
                          <ArrowRight
                            aria-hidden
                            className="size-5 text-muted transition-transform duration-base group-hover:translate-x-1 group-hover:text-neon"
                          />
                        </Link>
                      </Menu.Link>
                      <ul className={cn('grid gap-1', isParts && 'grid-cols-2')}>
                        {department.children.map((category) => {
                          const Icon = categoryIcon(category.slug);
                          return (
                            <li key={category.slug}>
                              <Menu.Link asChild>
                                <Link
                                  href={categoryHref(department.slug, category.slug)}
                                  className="group flex min-h-12 items-center gap-3 rounded-lg px-3 py-2 transition-colors duration-fast hover:bg-hover"
                                >
                                  <Icon
                                    aria-hidden
                                    className="size-5 shrink-0 text-muted transition-colors group-hover:text-neon"
                                  />
                                  <span>
                                    <span className="block font-medium type-small">{category.name}</span>
                                    {category.children.length > 0 && (
                                      <span className="line-clamp-1 text-xs text-muted">
                                        {category.children.map((child) => child.name).join(', ')}
                                      </span>
                                    )}
                                  </span>
                                </Link>
                              </Menu.Link>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  );
                })}
              </div>
            </div>
          </Menu.Content>
        </Menu.Item>
        {MAIN_LINKS.map(({ href, label }) => (
          <Menu.Item key={href}>
            <Menu.Link asChild active={isActive(href)}>
              <Link href={href} className={cn(item, isActive(href) && 'after:scale-x-100')}>
                {label}
              </Link>
            </Menu.Link>
          </Menu.Item>
        ))}
      </Menu.List>
    </Menu.Root>
  );
}

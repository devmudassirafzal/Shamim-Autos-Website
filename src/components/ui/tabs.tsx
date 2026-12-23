'use client';

import { Tabs as Primitive } from 'radix-ui';
import { type ComponentProps } from 'react';
import { cn } from '@/lib/utils';

export const Tabs = Primitive.Root;

export const TabsList = ({ className, ...props }: ComponentProps<typeof Primitive.List>) => (
  <Primitive.List className={cn('flex gap-1 overflow-x-auto border-b border-line', className)} {...props} />
);

export const TabsTrigger = ({ className, ...props }: ComponentProps<typeof Primitive.Trigger>) => (
  <Primitive.Trigger
    className={cn(
      'relative h-12 shrink-0 px-4 text-muted transition-colors duration-fast type-h4 after:absolute after:inset-x-4 after:bottom-0 after:h-0.5 after:origin-left after:scale-x-0 after:bg-neon after:transition-transform after:duration-base after:ease-out-expo hover:text-fg focus-visible:-outline-offset-2 disabled:pointer-events-none disabled:opacity-45 data-[state=active]:text-fg data-[state=active]:after:scale-x-100',
      className,
    )}
    {...props}
  />
);

export const TabsContent = ({ className, ...props }: ComponentProps<typeof Primitive.Content>) => (
  <Primitive.Content className={cn('animate-fade-in pt-6', className)} {...props} />
);

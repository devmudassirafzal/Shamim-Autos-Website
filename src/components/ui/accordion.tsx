'use client';

import { Plus } from 'lucide-react';
import { Accordion as Primitive } from 'radix-ui';
import { type ComponentProps } from 'react';
import { cn } from '@/lib/utils';

export const Accordion = Primitive.Root;

export const AccordionItem = ({ className, ...props }: ComponentProps<typeof Primitive.Item>) => (
  <Primitive.Item className={cn('border-b border-line', className)} {...props} />
);

export const AccordionTrigger = ({
  className,
  children,
  ...props
}: ComponentProps<typeof Primitive.Trigger>) => (
  <Primitive.Header>
    <Primitive.Trigger
      className={cn(
        'group flex min-h-14 w-full items-center justify-between gap-4 py-3 text-left transition-colors duration-fast type-h4 hover:text-accent-ink disabled:pointer-events-none disabled:opacity-45',
        className,
      )}
      {...props}
    >
      {children}
      <Plus
        aria-hidden
        className="size-5 shrink-0 transition-transform duration-base ease-out-expo group-data-[state=open]:rotate-45 group-data-[state=open]:text-accent-ink"
      />
    </Primitive.Trigger>
  </Primitive.Header>
);

export const AccordionContent = ({ className, ...props }: ComponentProps<typeof Primitive.Content>) => (
  <Primitive.Content className={cn('animate-fade-in pb-6 text-muted type-body', className)} {...props} />
);

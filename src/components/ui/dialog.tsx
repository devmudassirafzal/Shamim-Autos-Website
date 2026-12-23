'use client';

import { X } from 'lucide-react';
import { Dialog as Primitive } from 'radix-ui';
import { type ComponentProps } from 'react';
import { cn } from '@/lib/utils';
import { Button } from './button';

export const Dialog = Primitive.Root;
export const DialogTrigger = Primitive.Trigger;
export const DialogClose = Primitive.Close;

const Overlay = () => (
  <Primitive.Overlay className="fixed inset-0 z-overlay bg-black/70 data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in" />
);

const CloseButton = () => (
  <Primitive.Close asChild>
    <Button variant="ghost" size="icon-sm" aria-label="Close" className="absolute top-4 right-4">
      <X aria-hidden />
    </Button>
  </Primitive.Close>
);

type ContentProps = ComponentProps<typeof Primitive.Content> & { title: string; description?: string };

const Heading = ({ title, description }: Pick<ContentProps, 'title' | 'description'>) => (
  <div className="grid gap-2 pr-12">
    <Primitive.Title className="type-h3">{title}</Primitive.Title>
    {description && (
      <Primitive.Description className="text-muted type-body">{description}</Primitive.Description>
    )}
  </div>
);

export function DialogContent({ title, description, className, children, ...props }: ContentProps) {
  return (
    <Primitive.Portal>
      <Overlay />
      <div className="pointer-events-none fixed inset-0 z-overlay grid place-items-center p-4">
        <Primitive.Content
          {...(description ? {} : { 'aria-describedby': undefined })}
          className={cn(
            'pointer-events-auto relative grid max-h-full w-full max-w-lg gap-6 overflow-y-auto rounded-card border border-line-strong bg-raised p-6 text-fg shadow-overlay data-[state=closed]:animate-fade-out data-[state=open]:animate-pop-in',
            className,
          )}
          {...props}
        >
          <Heading title={title} description={description} />
          {children}
          <CloseButton />
        </Primitive.Content>
      </div>
    </Primitive.Portal>
  );
}

const SIDES = {
  right: 'inset-y-0 right-0 w-full max-w-md border-l [--slide-x:100%]',
  left: 'inset-y-0 left-0 w-full max-w-md border-r [--slide-x:-100%]',
  bottom: 'inset-x-0 bottom-0 max-h-[85dvh] rounded-t-card border-t [--slide-y:100%]',
} as const;

/** A panel that slides in from an edge. Used for the cart, filters and mobile sheets. */
export function SheetContent({
  side = 'right',
  title,
  description,
  className,
  children,
  ...props
}: ContentProps & { side?: keyof typeof SIDES }) {
  return (
    <Primitive.Portal>
      <Overlay />
      <Primitive.Content
        {...(description ? {} : { 'aria-describedby': undefined })}
        className={cn(
          'fixed z-overlay flex flex-col gap-6 overflow-y-auto border-line-strong bg-raised p-6 pb-[calc(24px+env(safe-area-inset-bottom))] text-fg shadow-overlay data-[state=closed]:animate-slide-out data-[state=open]:animate-slide-in',
          SIDES[side],
          className,
        )}
        {...props}
      >
        <Heading title={title} description={description} />
        {children}
        <CloseButton />
      </Primitive.Content>
    </Primitive.Portal>
  );
}

'use client';

import { Tooltip as Primitive } from 'radix-ui';
import { type ReactNode } from 'react';

/** For extra detail only. Touch screens have no hover, so never hide essential information here. */
export function Tooltip({ content, children }: { content: string; children: ReactNode }) {
  return (
    <Primitive.Provider delayDuration={250}>
      <Primitive.Root>
        <Primitive.Trigger asChild>{children}</Primitive.Trigger>
        <Primitive.Portal>
          <Primitive.Content
            sideOffset={8}
            collisionPadding={16}
            className="z-tooltip max-w-64 animate-pop-in rounded-lg border border-line-strong bg-raised px-3 py-2 text-fg shadow-overlay type-small"
          >
            {content}
          </Primitive.Content>
        </Primitive.Portal>
      </Primitive.Root>
    </Primitive.Provider>
  );
}

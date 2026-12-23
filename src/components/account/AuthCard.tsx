import type { ReactNode } from 'react';

/** Narrow card for the sign-in, sign-up and password pages. */
export const AuthCard = ({
  title,
  text,
  children,
  footer,
}: Record<'title' | 'text' | 'children' | 'footer', ReactNode>) => (
  <div className="container-page grid min-h-[70dvh] place-items-center py-10 sm:py-16">
    <div className="grid w-full max-w-md gap-6">
      <header className="grid gap-2 text-center">
        <h1 className="type-h1">{title}</h1>
        <p className="text-muted type-body">{text}</p>
      </header>
      <div className="rounded-card border border-line bg-surface p-5 sm:p-8">{children}</div>
      <p className="text-center text-muted type-body">{footer}</p>
    </div>
  </div>
);

export const AUTH_LINK = 'font-medium text-accent-ink underline underline-offset-4';

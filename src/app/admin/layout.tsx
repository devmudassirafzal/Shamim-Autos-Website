import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { ToastArea } from '@/components/ui/ToastArea';

export const metadata: Metadata = {
  title: { default: 'Admin', template: '%s | Admin' },
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
};

/** The admin is always dark, whatever theme the shop is set to. */
export default function AdminRootLayout({ children }: { children: ReactNode }) {
  return (
    <div className="surface-dark min-h-dvh bg-bg text-fg">
      {children}
      <ToastArea />
    </div>
  );
}

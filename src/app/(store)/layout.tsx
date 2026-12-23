import type { ReactNode } from 'react';
import { AccountSync } from '@/components/account/AccountSync';
import { CartDrawer } from '@/components/cart/CartDrawer';
import { BottomNav } from '@/components/layout/BottomNav';
import { Footer } from '@/components/layout/Footer';
import { Header } from '@/components/layout/Header';
import { TopBar } from '@/components/layout/TopBar';
import { WhatsAppFloat } from '@/components/layout/WhatsAppFloat';
import { ToastArea } from '@/components/ui/ToastArea';

export default function StoreLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <a
        href="#content"
        className="sr-only z-tooltip rounded-pill bg-neon px-6 py-3 font-bold text-void focus:not-sr-only focus:fixed focus:top-4 focus:left-4"
      >
        Skip to content
      </a>
      <TopBar />
      <Header />
      <main id="content" tabIndex={-1} className="min-h-[60dvh] outline-none">
        {children}
      </main>
      <Footer />
      <BottomNav />
      <WhatsAppFloat />
      <CartDrawer />
      <AccountSync />
      <ToastArea />
    </>
  );
}

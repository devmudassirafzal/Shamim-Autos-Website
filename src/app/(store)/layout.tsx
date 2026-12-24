import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { AccountSync } from '@/components/account/AccountSync';
import { CartDrawer } from '@/components/cart/CartDrawer';
import { BottomNav } from '@/components/layout/BottomNav';
import { PlannedNotice } from '@/components/content/PlannedNotice';
import { Analytics } from '@/components/layout/Analytics';
import { Footer } from '@/components/layout/Footer';
import { Header } from '@/components/layout/Header';
import { TopBar } from '@/components/layout/TopBar';
import { WhatsAppFloat } from '@/components/layout/WhatsAppFloat';
import { ToastArea } from '@/components/ui/ToastArea';
import { site } from '@/config/site';
import { getStoreInfo } from '@/server/store-info';

export async function generateMetadata(): Promise<Metadata> {
  const store = await getStoreInfo();
  return {
    title: { default: store.seoTitle, template: `%s | ${site.shortName}` },
    description: store.seoDescription,
  };
}

export default async function StoreLayout({ children }: { children: ReactNode }) {
  const store = await getStoreInfo();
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
        {store.maintenance ? (
          <PlannedNotice title="Back soon" eyebrow="Maintenance" description={store.maintenanceMessage} />
        ) : (
          children
        )}
      </main>
      <Footer />
      <BottomNav />
      <WhatsAppFloat />
      <CartDrawer />
      <AccountSync />
      <ToastArea />
      <Analytics ga4Id={store.ga4Id} metaPixelId={store.metaPixelId} />
    </>
  );
}

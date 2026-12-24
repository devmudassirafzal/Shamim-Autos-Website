import 'server-only';
import { cache } from 'react';
import type { BrandIconName } from '@/components/brand/BrandIcon';
import { site } from '@/config/site';
import { getSetting } from './settings';

const SOCIAL: { key: 'facebook' | 'instagram' | 'tiktok' | 'youtube'; label: string }[] = [
  { key: 'facebook', label: 'Facebook' },
  { key: 'instagram', label: 'Instagram' },
  { key: 'tiktok', label: 'TikTok' },
  { key: 'youtube', label: 'YouTube' },
];

/** The shop's details as staff set them in Settings, falling back to src/config/site.ts. */
export const getStoreInfo = cache(async () => {
  const store = await getSetting('store');
  const lines = (text: string) =>
    text
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
  return {
    address: store.address || site.address,
    mapUrl: store.mapUrl || null,
    openingHours: lines(store.openingHours || site.openingHours || ''),
    email: store.email || site.email,
    phones: lines(store.phones).map((display) => ({
      display,
      href: `tel:${display.replace(/[^\d+]/g, '')}`,
    })),
    social: [
      ...site.social,
      ...SOCIAL.filter(({ key }) => store[key]).map(({ key, label }) => ({
        name: key as BrandIconName,
        label,
        href: store[key],
      })),
    ],
    seoTitle: store.seoTitle || `${site.name} | Car parts and styling in Pakistan`,
    seoDescription: store.seoDescription || site.description,
    ga4Id: store.ga4Id || null,
    metaPixelId: store.metaPixelId || null,
    maintenance: store.maintenance,
    maintenanceMessage:
      store.maintenanceMessage ||
      'We are updating the website and will be back shortly. You can still order on WhatsApp.',
  };
});

/** Online orders and bookings stop while the site is in maintenance mode. */
export const MAINTENANCE_REFUSAL = {
  ok: false,
  message:
    'The website is being updated, so we cannot take this online right now. Please message us on WhatsApp.',
} as const;

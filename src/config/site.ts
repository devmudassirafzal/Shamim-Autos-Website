import { type BrandIconName } from '@/components/brand/BrandIcon';

type Social = { name: BrandIconName; label: string; href: string };

const WHATSAPP_NUMBER = '923336021857';

export const site = {
  name: 'Shamim Autos & Decoration',
  shortName: 'Shamim Autos',
  promise: 'The right part. The right look. Delivered to your door.',
  description:
    'Car spare parts, oils, decoration and accessories delivered all over Pakistan. Oil change, turning work and installation by Shamim Autos. Cash on Delivery available.',
  url: process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000',
  phone: { display: '0333-6021857', href: 'tel:+923336021857' },

  // Not supplied by the owner yet. The footer shows each one as soon as it is filled in.
  address: null as string | null,
  openingHours: null as string | null,
  email: null as string | null,
  social: [] as Social[],
};

export const whatsappLink = (message = 'Hi Shamim Autos, I need help with...') =>
  `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;

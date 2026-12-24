import { z } from 'zod';
import { WHATSAPP_EVENTS, WHATSAPP_SERVICE } from '@/lib/order-messages';

const text = (max: number) => z.string().trim().max(max, `Keep it under ${max} characters.`);
const link = z.union([
  z.literal(''),
  z.url({ protocol: /^https$/, message: 'Paste the full link, starting with https://' }).max(500),
]);

export const storeSchema = z.object({
  address: text(200),
  mapUrl: link,
  openingHours: text(300),
  phones: text(200).refine(
    (value) => value.split('\n').every((line) => !line.trim() || /^[\d\s+()-]{7,20}$/.test(line.trim())),
    'One phone number per line, digits only.',
  ),
  email: z.union([z.literal(''), z.email('Enter a valid email, or leave it empty.')]),
  facebook: link,
  instagram: link,
  tiktok: link,
  youtube: link,
  seoTitle: text(70),
  seoDescription: text(170),
  ga4Id: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^(G-[A-Z0-9]{4,15})?$/, 'A GA4 measurement ID looks like G-ABC123XYZ.'),
  metaPixelId: z
    .string()
    .trim()
    .regex(/^(\d{6,20})?$/, 'A Meta Pixel ID is a number, like 123456789012345.'),
  maintenance: z.boolean(),
  maintenanceMessage: text(300),
});
export type StoreInput = z.input<typeof storeSchema>;

export const alertsSchema = z.object({
  staffEmail: z.union([z.literal(''), z.email('Enter a valid email, or leave it empty.')]),
  order: z.boolean(),
  payment: z.boolean(),
  booking: z.boolean(),
  quote: z.boolean(),
  lowStock: z.boolean(),
});
export type AlertsInput = z.input<typeof alertsSchema>;

export const TEMPLATE_KEYS = [...Object.keys(WHATSAPP_EVENTS), ...Object.keys(WHATSAPP_SERVICE)] as (
  keyof typeof WHATSAPP_EVENTS | keyof typeof WHATSAPP_SERVICE
)[];

export const templatesSchema = z.object(
  Object.fromEntries(
    TEMPLATE_KEYS.map((key) => [
      key,
      text(600).min(10, 'Write the message, or reset it to the standard one.'),
    ]),
  ) as Record<(typeof TEMPLATE_KEYS)[number], z.ZodString>,
);
export type TemplatesInput = z.input<typeof templatesSchema>;

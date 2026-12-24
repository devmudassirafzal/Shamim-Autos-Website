import 'server-only';
import { cache } from 'react';
import { z } from 'zod';
import { rupees } from '@/lib/money';
import { WHATSAPP_EVENTS, WHATSAPP_SERVICE } from '@/lib/order-messages';
import { db } from './db';

// Shop settings live in the Setting table as one row per group. Missing rows or fields use these defaults.

const paisa = z.int().min(0);

/** One way to pay: whether checkout offers it, and the steps shown with the account details. */
const paymentMethod = z
  .object({
    enabled: z.boolean().default(true),
    instructions: z.string().trim().max(600).default(''),
  })
  .prefault({});

const optionalText = (max: number) => z.string().trim().max(max).default('');

const SCHEMAS = {
  /** What the site says about the shop. Empty fields fall back to src/config/site.ts or are hidden. */
  store: z.object({
    address: optionalText(200),
    mapUrl: optionalText(500),
    /** One line per day or group of days, as shown in the footer. */
    openingHours: optionalText(300),
    /** More numbers to call, one per line. The main number and WhatsApp are in src/config/site.ts. */
    phones: optionalText(200),
    email: optionalText(120),
    facebook: optionalText(300),
    instagram: optionalText(300),
    tiktok: optionalText(300),
    youtube: optionalText(300),
    seoTitle: optionalText(70),
    seoDescription: optionalText(170),
    ga4Id: optionalText(20),
    metaPixelId: optionalText(20),
    maintenance: z.boolean().default(false),
    maintenanceMessage: optionalText(300),
  }),
  /** Which staff alerts are also emailed. The bell always shows them. */
  alerts: z.object({
    order: z.boolean().default(true),
    payment: z.boolean().default(true),
    booking: z.boolean().default(true),
    quote: z.boolean().default(true),
    lowStock: z.boolean().default(true),
  }),
  payments: z.object({
    COD: paymentMethod,
    JAZZCASH: paymentMethod,
    EASYPAISA: paymentMethod,
    BANK_TRANSFER: paymentMethod,
  }),
  commerce: z.object({
    /** Largest order total that can be paid in cash. Null means no limit. */
    maxCodPaisa: paisa.nullable().default(rupees(50_000)),
    codFeePaisa: paisa.default(0),
    /** Used for products with no weight, so parcels are never priced as weightless. */
    defaultItemGrams: z.int().min(1).default(500),
    pickupEnabled: z.boolean().default(true),
  }),
  bookings: z.object({
    /** Customers can cancel or move a booking until this many hours before it starts. */
    changeCutoffHours: z.int().min(0).max(168).default(12),
    /** The earliest slot offered is at least this far ahead, so staff can prepare. */
    minNoticeMinutes: z.int().min(0).max(10_080).default(120),
    /** How far ahead bookings can be made. */
    daysAhead: z.int().min(1).max(180).default(30),
    /** Where new bookings and quote requests are emailed. Empty sends them to the owner accounts. */
    staffEmail: z.email().nullable().default(null),
  }),
  admin: z.object({
    /** Staff are signed out after this many minutes without using the admin. */
    idleMinutes: z.int().min(5).max(720).default(30),
    /** And after this many hours in any case. */
    maxHours: z.int().min(1).max(72).default(12),
  }),
  'whatsapp-templates': z.object({
    placed: z.string().default(WHATSAPP_EVENTS.placed),
    paymentVerified: z.string().default(WHATSAPP_EVENTS.paymentVerified),
    paymentRejected: z.string().default(WHATSAPP_EVENTS.paymentRejected),
    confirmed: z.string().default(WHATSAPP_EVENTS.confirmed),
    packed: z.string().default(WHATSAPP_EVENTS.packed),
    shipped: z.string().default(WHATSAPP_EVENTS.shipped),
    readyForPickup: z.string().default(WHATSAPP_EVENTS.readyForPickup),
    delivered: z.string().default(WHATSAPP_EVENTS.delivered),
    cancelled: z.string().default(WHATSAPP_EVENTS.cancelled),
    returned: z.string().default(WHATSAPP_EVENTS.returned),
    refunded: z.string().default(WHATSAPP_EVENTS.refunded),
    bookingConfirmed: z.string().default(WHATSAPP_SERVICE.bookingConfirmed),
    bookingCancelled: z.string().default(WHATSAPP_SERVICE.bookingCancelled),
    bookingCompleted: z.string().default(WHATSAPP_SERVICE.bookingCompleted),
    bookingNoShow: z.string().default(WHATSAPP_SERVICE.bookingNoShow),
    quoteReply: z.string().default(WHATSAPP_SERVICE.quoteReply),
  }),
};

type Settings = { [K in keyof typeof SCHEMAS]: z.output<(typeof SCHEMAS)[K]> };

export const getSetting = cache(async <K extends keyof Settings>(key: K): Promise<Settings[K]> => {
  const row = await db().setting.findUnique({ where: { key } });
  const parsed = SCHEMAS[key].safeParse(row?.value ?? {});
  // A broken value must not take the checkout down.
  if (!parsed.success) console.error(`Setting "${key}" is not valid, using defaults`, parsed.error.issues);
  return (parsed.success ? parsed.data : SCHEMAS[key].parse({})) as Settings[K];
});

export type SettingKey = keyof Settings;
export type SettingValue<K extends SettingKey> = Settings[K];

/**
 * Saves a whole settings group after checking it against its schema. Returns the saved value, so the caller can
 * log what changed. Pass the transaction to keep the save and its activity log together.
 */
export async function saveSetting<K extends SettingKey>(
  key: K,
  value: z.input<(typeof SCHEMAS)[K]>,
  tx: Pick<ReturnType<typeof db>, 'setting'> = db(),
): Promise<Settings[K]> {
  const parsed = SCHEMAS[key].parse(value) as Settings[K];
  const json = JSON.parse(JSON.stringify(parsed));
  await tx.setting.upsert({ where: { key }, create: { key, value: json }, update: { value: json } });
  return parsed;
}

/** The schema for a group, so forms can check input against the same rules the server uses. */
export const settingSchema = <K extends SettingKey>(key: K) => SCHEMAS[key];

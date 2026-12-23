import 'server-only';
import { cache } from 'react';
import { z } from 'zod';
import { rupees } from '@/lib/money';
import { WHATSAPP_EVENTS } from '@/lib/order-messages';
import { db } from './db';

// Shop settings live in the Setting table as one row per group. Missing rows or fields use these defaults.

const paisa = z.int().min(0);

const SCHEMAS = {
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
    shipped: z.string().default(WHATSAPP_EVENTS.shipped),
    readyForPickup: z.string().default(WHATSAPP_EVENTS.readyForPickup),
    delivered: z.string().default(WHATSAPP_EVENTS.delivered),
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

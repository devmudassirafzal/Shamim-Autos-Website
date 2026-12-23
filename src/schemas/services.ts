import { z } from 'zod';
import { DAY_PATTERN } from '@/lib/slots';
import { mobileField, nameField, optionalEmail } from './checkout';

const optionalText = (max: number) => z.string().trim().max(max, `Keep this under ${max} characters.`);

export const vehicleField = z
  .string()
  .trim()
  .min(2, 'Tell us which car, like Corolla 2019.')
  .max(80, 'Keep this under 80 characters.');

export const slotField = z
  .string()
  .min(1, 'Choose a date and time.')
  .refine((value) => !Number.isNaN(Date.parse(value)), 'Choose a date and time.');

export const BOOKABLE = ['oil-change', 'decoration'] as const;

export const bookingSchema = z
  .object({
    service: z.enum(BOOKABLE),
    name: nameField,
    phone: mobileField,
    email: optionalEmail,
    vehicle: vehicleField,
    packageId: z.string(),
    oilPreference: optionalText(80),
    addonIds: z.array(z.string()).max(10),
    offeringId: z.string(),
    products: optionalText(400),
    startsAt: slotField,
    notes: optionalText(500),
  })
  .refine((value) => value.service !== 'oil-change' || value.packageId !== '', {
    path: ['packageId'],
    message: 'Choose a package.',
    when: ({ value }) => typeof (value as { packageId?: unknown })?.packageId === 'string',
  })
  .refine((value) => value.service !== 'decoration' || value.offeringId !== '', {
    path: ['offeringId'],
    message: 'Choose what we should fit or do.',
    when: ({ value }) => typeof (value as { offeringId?: unknown })?.offeringId === 'string',
  });

export type BookingInput = z.input<typeof bookingSchema>;

export const rescheduleSchema = z.object({ startsAt: slotField });

export const QUOTE_SERVICES = ['turning', 'decoration'] as const;
export const MAX_QUOTE_PHOTOS = 5;

export const quoteSchema = z.object({
  service: z.enum(QUOTE_SERVICES),
  name: nameField,
  phone: mobileField,
  email: optionalEmail,
  vehicle: optionalText(80),
  description: z
    .string()
    .trim()
    .min(10, 'Tell us a little more about the job, at least a sentence.')
    .max(2000, 'Keep this under 2,000 characters.'),
  measurements: optionalText(500),
  preferredDate: z
    .string()
    .refine((value) => value === '' || DAY_PATTERN.test(value), 'Choose a date from the calendar.'),
});

export type QuoteInput = z.input<typeof quoteSchema>;

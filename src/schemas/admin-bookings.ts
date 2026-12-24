import { z } from 'zod';
import { fromPakistanInput } from '@/lib/admin-format';
import { mobileField, nameField, optionalEmail } from './checkout';

// Admin booking forms. Shared by the forms in the browser and the server actions that check them again.

export const walkInSchema = z
  .object({
    serviceId: z.string().min(1, 'Choose a service.').max(40),
    packageId: z.string().max(40).default(''),
    /** A slot from the list, as an ISO time. */
    slot: z.string().max(40).default(''),
    squeeze: z.boolean().default(false),
    /** For a squeezed-in booking: "2026-12-24T15:30", Pakistan time. */
    at: z.string().max(20).default(''),
    name: nameField,
    phone: mobileField,
    email: optionalEmail,
    vehicle: z.string().trim().max(80, 'Keep this under 80 characters.').default(''),
    notes: z.string().trim().max(500, 'Keep this under 500 characters.').default(''),
    staffNote: z.string().trim().max(1000, 'Keep this under 1,000 characters.').default(''),
  })
  .superRefine((value, context) => {
    if (value.squeeze && !fromPakistanInput(value.at))
      context.addIssue({ code: 'custom', path: ['at'], message: 'Choose the date and time.' });
    if (!value.squeeze && Number.isNaN(Date.parse(value.slot)))
      context.addIssue({ code: 'custom', path: ['slot'], message: 'Choose a free time.' });
  });

export type WalkInInput = z.input<typeof walkInSchema>;

export const bookingRulesSchema = z.object({
  changeCutoffHours: z.int('Whole hours only.').min(0).max(168, 'At most 168 hours (a week).'),
  minNoticeMinutes: z.int('Whole minutes only.').min(0).max(10_080, 'At most a week.'),
  daysAhead: z.int('Whole days only.').min(1, 'At least 1 day.').max(180, 'At most 180 days.'),
  staffEmail: z.union([z.literal(''), z.email('Enter a valid email, or leave it empty.')]),
});

export type BookingRulesInput = z.input<typeof bookingRulesSchema>;

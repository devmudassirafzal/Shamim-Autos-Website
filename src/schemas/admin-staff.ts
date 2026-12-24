import { z } from 'zod';

export const staffRole = z.enum(['STAFF', 'MANAGER', 'OWNER'], 'Choose a role.');

export const newStaffSchema = z.object({
  name: z.string().trim().min(2, 'Enter their name.').max(80),
  email: z.email('Enter a valid email.').trim().toLowerCase(),
  role: staffRole,
});
export type NewStaffInput = z.input<typeof newStaffSchema>;

export const passwordSchema = z
  .object({
    current: z.string().min(1, 'Enter your current password.'),
    next: z
      .string()
      .min(10, 'Use at least 10 characters.')
      .max(128)
      .regex(/[a-z]/i, 'Mix letters and numbers.')
      .regex(/\d/, 'Mix letters and numbers.'),
    repeat: z.string(),
  })
  .refine((value) => value.next === value.repeat, { path: ['repeat'], message: 'The two passwords differ.' });
export type PasswordInput = z.input<typeof passwordSchema>;

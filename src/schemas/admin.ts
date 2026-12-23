import { z } from 'zod';
import { signInSchema } from './account';

export const adminSignInSchema = signInSchema;

export const adminCodeSchema = z.object({
  code: z
    .string()
    .trim()
    .min(1, 'Enter the code from your app.')
    .max(20)
    .refine((value) => /^\d{3}\s?\d{3}$/.test(value) || /^[A-Za-z2-7]{4}-?[A-Za-z2-7]{4}$/.test(value), {
      message: 'Enter the 6-digit code, or a recovery code like ABCD-EFGH.',
    }),
});

export const totpConfirmSchema = z.object({
  code: z
    .string()
    .trim()
    .regex(/^\d{3}\s?\d{3}$/, 'Enter the 6-digit code your app shows.'),
});

export const totpDisableSchema = totpConfirmSchema.extend({
  password: z.string().min(1, 'Enter your password.').max(200),
});

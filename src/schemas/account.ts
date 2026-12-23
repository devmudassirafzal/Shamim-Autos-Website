import { z } from 'zod';
import { resolveVehicle } from '@/lib/vehicle';
import { addressFields, mobileField, nameField, optionalEmail, withAddressRules } from './checkout';

export const passwordField = z
  .string()
  .min(8, 'Use at least 8 characters.')
  // bcrypt ignores everything after 72 bytes.
  .refine((value) => new TextEncoder().encode(value).length <= 72, 'That password is too long.');

export const signInSchema = z.object({
  login: z.string().trim().min(1, 'Enter your email or mobile number.').max(254),
  password: z.string().min(1, 'Enter your password.').max(200),
});

export const signUpSchema = z.object({
  name: nameField,
  phone: mobileField,
  email: optionalEmail,
  password: passwordField,
});

export const forgotPasswordSchema = z.object({ login: signInSchema.shape.login });

export const resetPasswordSchema = z
  .object({ password: passwordField, again: z.string() })
  .refine((value) => value.password === value.again, {
    path: ['again'],
    message: 'The two passwords are not the same.',
  });

export const profileSchema = z.object({
  name: nameField,
  phone: mobileField,
  email: optionalEmail,
  /** Needed only when the mobile number or email changes. */
  password: z.string().max(200),
});

export const changePasswordSchema = z
  .object({
    current: z.string().min(1, 'Enter your current password.').max(200),
    password: passwordField,
    again: z.string(),
  })
  .refine((value) => value.password === value.again, {
    path: ['again'],
    message: 'The two passwords are not the same.',
  });

export const savedAddressSchema = withAddressRules(
  z.object({
    label: z.string().trim().max(30, 'Keep this under 30 characters.'),
    name: nameField,
    phone: mobileField,
    ...addressFields,
    isDefault: z.boolean(),
  }),
);

export const vehicleSchema = z
  .object({ make: z.string(), model: z.string(), year: z.number(), variant: z.string().optional() })
  .transform((value, context) => {
    const vehicle = resolveVehicle(value);
    if (vehicle) return vehicle;
    context.addIssue({ code: 'custom', message: 'Choose a make, model and year.' });
    return z.NEVER;
  });

export const syncSchema = z.object({
  cart: z.array(z.object({ variantId: z.cuid(), quantity: z.int().min(1).max(999) })).max(60),
  wishlist: z.array(z.cuid()).max(200),
});
export type SavedLists = z.output<typeof syncSchema>;

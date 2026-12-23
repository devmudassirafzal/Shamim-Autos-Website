import { z } from 'zod';
import { ALL_CITIES, OTHER_CITY } from '@/config/cities';
import { normalizeMobile } from '@/lib/phone';

export const MOBILE_HINT = 'Enter an 11-digit mobile number, like 0333 1234567.';

export const mobileField = z
  .string()
  .trim()
  .min(1, 'Enter your mobile number.')
  .transform((value, context) => {
    const mobile = normalizeMobile(value);
    if (mobile) return mobile;
    context.addIssue({ code: 'custom', message: MOBILE_HINT });
    return z.NEVER;
  });

export const nameField = z.string().trim().min(3, 'Enter your full name.').max(80, 'That name is too long.');

export const optionalEmail = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .refine(
    (value) => value === '' || z.email().safeParse(value).success,
    'Enter a full email, like name@example.com.',
  );

const optionalText = (max: number) => z.string().trim().max(max, `Keep this under ${max} characters.`);

/** Address fields, shared by checkout and saved addresses. */
export const addressFields = {
  city: z.string(),
  /** Only used when the city is not in the list. */
  town: optionalText(60),
  address: optionalText(300),
  landmark: optionalText(120),
};

type AddressValue = { city: string; town: string; address: string; delivery?: string };

/**
 * Adds the address rules, which depend on each other, to a form schema. Zod normally skips such
 * rules while another field is wrong; `when` runs them anyway, so all mistakes show at once.
 */
export function withAddressRules<Out extends AddressValue, In>(
  schema: z.ZodType<Out, In>,
): z.ZodType<Out, In> {
  const rule = (path: keyof AddressValue, message: string, isRight: (value: AddressValue) => boolean) => ({
    check: (value: AddressValue) => value.delivery === 'PICKUP' || isRight(value),
    params: {
      path: [path],
      message,
      when: ({ value }: { value: unknown }) => {
        const { city, town, address } = (value ?? {}) as Record<string, unknown>;
        return [city, town, address].every((item) => typeof item === 'string');
      },
    },
  });
  const rules = [
    rule('city', 'Choose your city.', ({ city }) => city === OTHER_CITY || ALL_CITIES.includes(city)),
    rule('town', 'Enter your city or town.', ({ city, town }) => city !== OTHER_CITY || town.length >= 2),
    rule(
      'address',
      'Enter your full address: house or shop number, street and area.',
      ({ address }) => address.length >= 10,
    ),
  ];
  return rules.reduce((result, { check, params }) => result.refine(check, params), schema);
}

export const checkoutSchema = withAddressRules(
  z.object({
    name: nameField,
    phone: mobileField,
    email: optionalEmail,
    delivery: z.enum(['COURIER', 'PICKUP']),
    ...addressFields,
    notes: optionalText(500),
    payment: z.enum(['COD', 'JAZZCASH', 'EASYPAISA', 'BANK_TRANSFER'], {
      error: 'Choose how you want to pay.',
    }),
    terms: z.boolean().refine((value) => value, 'Please accept the terms to place your order.'),
  }),
);

export type CheckoutInput = z.input<typeof checkoutSchema>;
export type CheckoutData = z.output<typeof checkoutSchema>;

export const transactionField = z
  .string()
  .trim()
  .max(40, 'That transaction ID is too long.')
  .regex(/^[A-Za-z0-9-]*$/, 'Use letters and numbers only.');

export const trackSchema = z.object({
  number: z.string().trim().min(1, 'Enter your order number.').max(40),
  phone: mobileField,
});

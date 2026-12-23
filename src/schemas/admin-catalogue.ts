import { z } from 'zod';
import { SLUG_PATTERN } from './admin-product';

// Categories, brands and cars, checked the same way in the browser and on the server.

const text = (max: number) => z.string().trim().max(max, `Keep it under ${max} characters.`);
const optional = (max: number) =>
  text(max)
    .optional()
    .transform((value) => value || null);
const slug = text(80)
  .min(1, 'Enter the web address.')
  .regex(SLUG_PATTERN, 'Use small letters, numbers and dashes only.');
const picture = z
  .string()
  .max(500)
  .optional()
  .transform((value) => value || null)
  .refine(
    (value) => !value || value.startsWith('/') || value.startsWith('https://'),
    'Upload the picture again.',
  );
const year = (label: string) =>
  z.coerce
    .number({ message: `Enter the ${label} year.` })
    .int(`Enter the ${label} year.`)
    .min(1950, 'Use a year from 1950.')
    .max(2100, 'That year is too far ahead.');

export const categorySchema = z.object({
  id: z.string().max(40).default(''),
  parentId: z
    .string()
    .max(40)
    .optional()
    .transform((value) => value || null),
  type: z.enum(['PARTS', 'DECORATION']),
  name: text(80).min(2, 'Enter the category name.'),
  slug,
  description: optional(500),
  seoText: optional(5000),
  imageUrl: picture,
  icon: optional(40),
  bannerUrl: picture,
  seoTitle: optional(70),
  seoDescription: optional(160),
  isActive: z.boolean(),
});
export type CategoryInput = z.input<typeof categorySchema>;

export const brandSchema = z.object({
  id: z.string().max(40).default(''),
  name: text(60).min(1, 'Enter the brand name.'),
  slug,
  logoUrl: picture,
});
export type BrandInput = z.input<typeof brandSchema>;

export const makeSchema = z.object({
  id: z.string().max(40).default(''),
  name: text(40).min(1, 'Enter the make, like Toyota.'),
  slug,
  isActive: z.boolean().default(true),
});

export const modelSchema = z
  .object({
    id: z.string().max(40).default(''),
    makeId: z.string().min(1, 'Choose the make.').max(40),
    name: text(60).min(1, 'Enter the model, like Corolla.'),
    slug,
    yearFrom: year('first'),
    yearTo: z.preprocess(
      (value) => (value === '' || value === null || value === undefined ? null : value),
      year('last').nullable(),
    ),
    isActive: z.boolean().default(true),
  })
  .refine((model) => model.yearTo === null || model.yearTo >= model.yearFrom, {
    path: ['yearTo'],
    message: 'The last year must be after the first.',
  });

export const vehicleVariantSchema = z.object({
  id: z.string().max(40).default(''),
  modelId: z.string().min(1).max(40),
  name: text(60).min(1, 'Enter the variant, like 1.3 GLi.'),
  engineCc: z.preprocess(
    (value) => (value === '' || value === null || value === undefined ? null : value),
    z.coerce.number().int('Whole cc only.').min(50).max(10_000).nullable(),
  ),
  fuel: optional(20),
});

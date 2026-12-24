import { z } from 'zod';
import { fromPakistanInput } from '@/lib/admin-format';
import { parseRupees } from '@/lib/money';

// The product form, checked the same way in the browser and in the server action.
// Inputs are text, as typed; the parsed values are paisa, whole numbers and dates.

export const text = (max: number) => z.string().trim().max(max, `Keep it under ${max} characters.`);
const optionalId = z.string().max(40).default('');

export const money = (label: string) =>
  z.string().transform((value, context) => {
    const paisa = parseRupees(value);
    if (paisa === null) {
      context.addIssue({ code: 'custom', message: `Enter the ${label} in rupees, like 12500.` });
      return z.NEVER;
    }
    return paisa;
  });

export const optionalMoney = (label: string) =>
  z.string().transform((value, context) => {
    if (!value.trim()) return null;
    const paisa = parseRupees(value);
    if (paisa === null) {
      context.addIssue({ code: 'custom', message: `Enter the ${label} in rupees, or leave it empty.` });
      return z.NEVER;
    }
    return paisa;
  });

export const whole = (label: string, max = 1_000_000) =>
  z.string().transform((value, context) => {
    const clean = value.trim().replace(/,/g, '');
    if (!/^\d+$/.test(clean) || Number(clean) > max) {
      context.addIssue({ code: 'custom', message: `Enter ${label} as a whole number.` });
      return z.NEVER;
    }
    return Number(clean);
  });

export const optionalWhole = (label: string) =>
  z.string().transform((value, context) => {
    const clean = value.trim().replace(/,/g, '');
    if (!clean) return null;
    if (!/^\d+$/.test(clean) || Number(clean) > 1_000_000) {
      context.addIssue({ code: 'custom', message: `Enter ${label} as a whole number, or leave it empty.` });
      return z.NEVER;
    }
    return Number(clean);
  });

const moment = z.string().transform((value, context) => {
  if (!value.trim()) return null;
  const date = fromPakistanInput(value);
  if (!date) {
    context.addIssue({ code: 'custom', message: 'Pick a date and time.' });
    return z.NEVER;
  }
  return date;
});

export const SKU_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._/-]*$/;

export const variantSchema = z
  .object({
    id: optionalId,
    name: text(60).min(1, 'Name this option, for example "Black" or "Standard".'),
    sku: text(60)
      .min(1, 'Enter the SKU.')
      .regex(SKU_PATTERN, 'Use letters, numbers, dots, dashes or slashes.'),
    partNumber: text(80),
    price: money('price'),
    salePrice: optionalMoney('sale price'),
    saleStartsAt: moment,
    saleEndsAt: moment,
    cost: optionalMoney('cost price'),
    stock: whole('the stock'),
    lowStockAt: whole('the low-stock limit', 100_000),
    weightGrams: optionalWhole('the weight'),
    isActive: z.boolean(),
  })
  .superRefine((variant, context) => {
    if (variant.salePrice !== null && variant.salePrice >= variant.price)
      context.addIssue({
        code: 'custom',
        path: ['salePrice'],
        message: 'The sale price must be lower than the price.',
      });
    if ((variant.saleStartsAt || variant.saleEndsAt) && variant.salePrice === null)
      context.addIssue({
        code: 'custom',
        path: ['salePrice'],
        message: 'Enter the sale price for these dates.',
      });
    if (variant.saleStartsAt && variant.saleEndsAt && variant.saleEndsAt <= variant.saleStartsAt)
      context.addIssue({
        code: 'custom',
        path: ['saleEndsAt'],
        message: 'The sale must end after it starts.',
      });
  });

export const imageSchema = z.object({
  id: optionalId,
  url: z.string().min(1).max(500),
  cloudinaryId: z.string().max(200).default(''),
  alt: text(160).min(1, 'Describe the picture for people who cannot see it.'),
  width: z.int().min(1).max(20_000),
  height: z.int().min(1).max(20_000),
});

export const compatibilitySchema = z
  .object({
    modelId: z.string().min(1).max(40),
    vehicleVariantId: optionalId,
    yearFrom: z.int().min(1950).max(2100),
    yearTo: z.int().min(1950).max(2100).nullable(),
    note: text(120),
  })
  .refine((row) => row.yearTo === null || row.yearTo >= row.yearFrom, {
    path: ['yearTo'],
    message: 'The last year must be after the first.',
  });

const videoUrl = z
  .string()
  .trim()
  .max(300)
  .refine(
    (value) =>
      !value ||
      /^https:\/\/(www\.)?(youtube\.com|youtu\.be|player\.vimeo\.com|vimeo\.com|res\.cloudinary\.com)\//.test(
        value,
      ),
    {
      message: 'Use a YouTube, Vimeo or Cloudinary link starting with https://',
    },
  );

export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const productSchema = z
  .object({
    id: optionalId,
    name: text(160).min(2, 'Enter the product name.'),
    slug: text(120)
      .min(2, 'Enter the web address.')
      .regex(SLUG_PATTERN, 'Use small letters, numbers and dashes only.'),
    type: z.enum(['PARTS', 'DECORATION']),
    categoryId: z.string().min(1, 'Choose a category.').max(40),
    brandId: optionalId,
    condition: z.enum(['NEW', 'USED']),
    status: z.enum(['DRAFT', 'ACTIVE', 'ARCHIVED']),
    isFeatured: z.boolean(),
    summary: text(300),
    /** Tiptap's document. The shop only draws the node types it knows. */
    description: z.unknown().nullable(),
    videoUrl,
    variants: z.array(variantSchema).min(1, 'Add at least one option.').max(30),
    images: z.array(imageSchema).max(20, 'Twenty pictures at most.'),
    specs: z
      .array(
        z.object({ name: text(60).min(1, 'Name the spec.'), value: text(200).min(1, 'Enter its value.') }),
      )
      .max(40),
    isUniversal: z.boolean(),
    compatibility: z.array(compatibilitySchema).max(500),
    relatedIds: z.array(z.string().max(40)).max(12),
    seoTitle: text(70),
    seoDescription: text(160),
  })
  .superRefine((product, context) => {
    const seen = new Map<string, number>();
    product.variants.forEach((variant, index) => {
      const key = variant.sku.toUpperCase();
      if (seen.has(key))
        context.addIssue({
          code: 'custom',
          path: ['variants', index, 'sku'],
          message: 'Two options have this SKU.',
        });
      seen.set(key, index);
    });
    const specNames = new Set<string>();
    product.specs.forEach((spec, index) => {
      const key = spec.name.toLowerCase();
      if (specNames.has(key))
        context.addIssue({
          code: 'custom',
          path: ['specs', index, 'name'],
          message: 'This spec is listed twice.',
        });
      specNames.add(key);
    });
    if (product.status === 'ACTIVE' && !product.images.length)
      context.addIssue({
        code: 'custom',
        path: ['images'],
        message: 'Add at least one picture before publishing.',
      });
  });

export type ProductInput = z.input<typeof productSchema>;
export type ProductData = z.output<typeof productSchema>;

export const emptyVariant = (): z.input<typeof variantSchema> => ({
  id: '',
  name: 'Standard',
  sku: '',
  partNumber: '',
  price: '',
  salePrice: '',
  saleStartsAt: '',
  saleEndsAt: '',
  cost: '',
  stock: '0',
  lowStockAt: '5',
  weightGrams: '',
  isActive: true,
});

import { z } from 'zod';
import { href, SLUG, sortOrder } from '@/lib/content';
import { optionalDate } from './admin-money';
import { optionalMoney, optionalWhole, text, whole } from './admin-product';

// Forms of the Content area. Values arrive as typed (strings), and the schemas turn them into what is saved.

const picture = z
  .string()
  .trim()
  .max(500)
  .refine(
    (value) => value === '' || /^https:\/\//.test(value) || value.startsWith('/'),
    'Upload a picture again.',
  );

const slug = z
  .string()
  .trim()
  .toLowerCase()
  .max(80)
  .regex(SLUG, 'Use small letters, numbers and dashes, like eid-lighting-offer.');

export const promoSchema = z
  .object({
    title: text(60).min(2, 'Give the banner a short title.'),
    text: text(160),
    linkLabel: text(30),
    linkHref: href,
    startsAt: optionalDate('start'),
    endsAt: optionalDate('end'),
    isPublished: z.boolean(),
    sortOrder,
  })
  .superRefine((value, context) => {
    if (value.linkLabel && !value.linkHref)
      context.addIssue({ code: 'custom', path: ['linkHref'], message: 'Add where the link goes.' });
    if (value.startsAt && value.endsAt && value.endsAt <= value.startsAt)
      context.addIssue({ code: 'custom', path: ['endsAt'], message: 'The end must be after the start.' });
  });

export type PromoInput = z.input<typeof promoSchema>;

export const testimonialSchema = z.object({
  name: text(60).min(2, "Add the customer's name."),
  city: text(40),
  vehicle: text(60),
  quote: text(400).min(10, 'Write what they said.'),
  rating: z.enum(['', '1', '2', '3', '4', '5']),
  isPublished: z.boolean(),
  sortOrder,
});

export type TestimonialInput = z.input<typeof testimonialSchema>;

export const lookbookSchema = z.object({
  title: text(80).min(2, 'Give the car a title.'),
  slug,
  description: text(600),
  vehicle: text(80),
  coverUrl: picture.refine((value) => value !== '', 'Upload the main picture.'),
  beforeUrl: picture,
  mediaUrls: z.array(picture).max(12),
  productIds: z.array(z.string().max(40)).max(12),
  status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']),
  sortOrder,
});

export type LookbookInput = z.input<typeof lookbookSchema>;

export const blogSchema = z
  .object({
    title: text(120).min(4, 'Write a title.'),
    slug,
    excerpt: text(300),
    body: z.unknown(),
    coverUrl: picture,
    seoTitle: text(70),
    seoDescription: text(170),
    status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']),
    /** Empty publishes now. A time ahead schedules the post. */
    publishedAt: optionalDate('publish time'),
  })
  .superRefine((value, context) => {
    if (value.status === 'PUBLISHED' && !value.excerpt)
      context.addIssue({
        code: 'custom',
        path: ['excerpt'],
        message: 'Add a short summary for the blog list.',
      });
  });

export type BlogInput = z.input<typeof blogSchema>;

export const serviceSchema = z.object({
  name: text(60).min(2, 'Name the service.'),
  summary: text(300),
  imageUrl: picture,
  videoUrl: picture,
  fromPrice: optionalMoney('starting price'),
  durationMinutes: whole('the minutes', 1440),
  isActive: z.boolean(),
});

export type ServiceInput = z.input<typeof serviceSchema>;

export const packageSchema = z.object({
  name: text(60).min(2, 'Name the package.'),
  description: text(300),
  /** One per line. */
  includes: text(1500),
  oilBrands: text(300),
  price: optionalMoney('price'),
  durationMinutes: optionalWhole('the minutes'),
  isPopular: z.boolean(),
  isActive: z.boolean(),
  sortOrder,
});

export type PackageInput = z.input<typeof packageSchema>;

export const offeringSchema = z.object({
  name: text(60).min(2, 'Name the job.'),
  description: text(300),
  isActive: z.boolean(),
  sortOrder,
});

export type OfferingInput = z.input<typeof offeringSchema>;

export const policySchema = z
  .object({
    title: text(80).min(2, 'Give the page a title.'),
    body: z.unknown(),
    isPublished: z.boolean(),
  })
  .refine((value) => !value.isPublished || value.body, {
    path: ['isPublished'],
    message: 'Write the page before publishing it.',
  });

export type PolicyInput = z.input<typeof policySchema>;

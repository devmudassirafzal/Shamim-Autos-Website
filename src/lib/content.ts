import { z } from 'zod';

// What staff can edit on the site's pages, as plain data. The admin forms, the server and the pages share
// these shapes, and every value has a default, so a page never shows an empty gap.

const line = (max: number) => z.string().trim().max(max, `Keep it under ${max} characters.`);

/** A list position typed in a form: "3" → 3. */
export const sortOrder = z
  .string()
  .trim()
  .regex(/^\d{1,3}$/, 'A whole number from 0 to 999.')
  .transform(Number);
/** A link inside this site, like "/shop", or a full https address. */
export const href = z
  .string()
  .trim()
  .max(300)
  .refine((value) => value === '' || /^\/(?!\/)/.test(value) || /^https:\/\//.test(value), {
    message: 'Start with / for a page on this site, or https:// for another site.',
  });
const mediaUrl = z
  .string()
  .trim()
  .max(500)
  .refine((value) => value === '' || /^https:\/\//.test(value) || value.startsWith('/'), {
    message: 'Use a full https address.',
  });

export const homeSchema = z.object({
  hero: z.object({
    line1: line(40).min(2, 'Write the first line of the headline.'),
    line2: line(40),
    text: line(240),
    primaryLabel: line(30).min(2, 'Name the main button.'),
    primaryHref: href.refine((value) => value !== '', 'Where the main button goes.'),
    whatsappLabel: line(30),
    /** A short muted loop for large screens. Phones and Save-Data visitors see the poster only. */
    videoUrl: mediaUrl,
    posterUrl: mediaUrl,
  }),
  trust: z.array(z.object({ title: line(40).min(2, 'Add a title.'), text: line(120) })).max(6),
  featuredCategoryIds: z.array(z.string().max(40)).max(12),
  counters: z
    .array(
      z.object({
        /** As shown, like "15,000". The home page counts up to the number in it. */
        value: line(12).regex(/^[\d,.]+$/, 'Digits only, like 15,000.'),
        suffix: line(4),
        label: line(40).min(2, 'Add a label.'),
      }),
    )
    .max(4),
  brands: z.array(z.object({ name: line(40).min(1, 'Add the brand name.'), logoUrl: mediaUrl })).max(24),
  finalCta: z.object({
    headline: line(80),
    text: line(200),
    buttonLabel: line(30),
    buttonHref: href,
  }),
});

export type HomeContent = z.output<typeof homeSchema>;
export type HomeInput = z.input<typeof homeSchema>;

export const HOME_DEFAULTS: HomeContent = {
  hero: {
    line1: 'Parts that fit.',
    line2: 'Style that shows.',
    text: 'Spare parts, oils and car decoration, delivered all over Pakistan. Oil change, turning work and installation at our workshop.',
    primaryLabel: 'Browse the shop',
    primaryHref: '/shop',
    whatsappLabel: 'Ask on WhatsApp',
    videoUrl: '',
    posterUrl: '',
  },
  trust: [
    { title: 'Delivery all over Pakistan', text: 'By courier to your door, or collect from the shop.' },
    { title: 'Cash on Delivery', text: 'Pay when it arrives, or by JazzCash, EasyPaisa or bank.' },
    { title: 'Checked fitment', text: 'Choose your car and see only parts that fit it.' },
  ],
  featuredCategoryIds: [],
  counters: [],
  brands: [],
  finalCta: {
    headline: 'Not sure what fits?',
    text: 'Send us your car and the part you need on WhatsApp. We reply with what fits and the price.',
    buttonLabel: 'Message us',
    buttonHref: '',
  },
};

export type PromoData = { text: string; linkLabel: string; linkHref: string };

export const aboutSchema = z.object({
  intro: line(400),
  sections: z.array(z.object({ title: line(80).min(2, 'Add a heading.'), body: line(2000) })).max(8),
  timeline: z
    .array(
      z.object({
        year: line(10).min(2, 'Add the year.'),
        title: line(80).min(2, 'Add a title.'),
        text: line(300),
      }),
    )
    .max(20),
});

export type AboutContent = z.output<typeof aboutSchema>;

export const ABOUT_DEFAULTS: AboutContent = {
  intro:
    'Shamim Autos & Decoration sells spare parts, oils and car decoration, and runs a workshop for oil changes, turning work and installation.',
  sections: [],
  timeline: [],
};

/** The policy pages, in footer order. The slug is the address under /policies. */
export const POLICIES = [
  { slug: 'delivery', title: 'Shipping & delivery' },
  { slug: 'returns', title: 'Returns & refunds' },
  { slug: 'warranty', title: 'Warranty' },
  { slug: 'privacy', title: 'Privacy' },
  { slug: 'terms', title: 'Terms' },
] as const;

export type PolicySlug = (typeof POLICIES)[number]['slug'];
export const isPolicySlug = (slug: string): slug is PolicySlug => POLICIES.some((item) => item.slug === slug);

/** General FAQ groups. Each service's questions use the topic "service:<slug>". */
export const FAQ_TOPICS = [
  { key: 'orders', label: 'Ordering' },
  { key: 'delivery', label: 'Delivery' },
  { key: 'payments', label: 'Payments' },
  { key: 'returns', label: 'Returns & warranty' },
  { key: 'fitment', label: 'Fitment' },
  { key: 'general', label: 'Other questions' },
] as const;

export const serviceTopic = (slug: string) => `service:${slug}`;

export const faqSchema = z.object({
  topic: z.string().trim().min(1).max(60),
  question: line(200).min(5, 'Write the question.'),
  answer: line(2000).min(2, 'Write the answer.'),
  sortOrder: sortOrder,
  isPublished: z.boolean(),
});

export type FaqInput = z.input<typeof faqSchema>;

export const slugify = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/[\s_]+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 80);

export const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

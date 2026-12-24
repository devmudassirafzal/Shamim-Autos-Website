import 'server-only';
import { cache } from 'react';
import {
  ABOUT_DEFAULTS,
  type AboutContent,
  aboutSchema,
  HOME_DEFAULTS,
  type HomeContent,
  homeSchema,
  type PolicySlug,
  type PromoData,
} from '@/lib/content';
import type { RichNode } from '@/lib/rich-text';
import { db } from './db';

// What the public pages read from the Content area. Pages that use these are revalidated by the admin actions
// on save, and every few minutes for scheduled items.

const block = (key: string) => db().contentBlock.findUnique({ where: { key } });

/** Saved home page content, with defaults for anything missing or broken. */
export const getHomeContent = cache(async (): Promise<HomeContent> => {
  const row = await block('home');
  const parsed = homeSchema.safeParse(row?.data);
  return parsed.success ? parsed.data : HOME_DEFAULTS;
});

export const getAboutContent = cache(async (): Promise<AboutContent> => {
  const row = await block('about');
  const parsed = aboutSchema.safeParse(row?.data);
  return parsed.success ? parsed.data : ABOUT_DEFAULTS;
});

/** Banners whose dates include now. */
export async function activePromos(now = new Date()) {
  const rows = await db().contentBlock.findMany({
    where: {
      type: 'promo',
      isPublished: true,
      AND: [
        { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
        { OR: [{ endsAt: null }, { endsAt: { gt: now } }] },
      ],
    },
    orderBy: { sortOrder: 'asc' },
    take: 3,
  });
  return rows.map((row) => ({
    id: row.id,
    title: row.title ?? '',
    ...(row.data as PromoData),
    endsAt: row.endsAt,
  }));
}

export const getTestimonials = () =>
  db().testimonial.findMany({
    where: { isPublished: true },
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
    take: 12,
    select: { id: true, name: true, city: true, vehicle: true, quote: true, rating: true },
  });

export async function featuredCategories(ids: string[]) {
  if (!ids.length) return [];
  const rows = await db().category.findMany({
    where: { id: { in: ids }, isActive: true },
    select: { id: true, name: true, path: true, imageUrl: true, description: true },
  });
  const byId = new Map(rows.map((row) => [row.id, row]));
  return ids.flatMap((id) => byId.get(id) ?? []);
}

export async function getPolicy(slug: PolicySlug) {
  const row = await db().contentBlock.findUnique({ where: { key: `policy:${slug}` } });
  if (!row?.isPublished) return null;
  return {
    title: row.title ?? '',
    body: (row.data as { body?: RichNode }).body ?? null,
    updatedAt: row.updatedAt,
  };
}

export const getFaqs = (topics?: string[]) =>
  db().faq.findMany({
    where: {
      isPublished: true,
      ...(topics ? { topic: { in: topics } } : { topic: { not: { startsWith: 'service:' } } }),
    },
    orderBy: [{ topic: 'asc' }, { sortOrder: 'asc' }],
    select: { id: true, topic: true, question: true, answer: true },
  });

const livePost = (now: Date) => ({ status: 'PUBLISHED' as const, publishedAt: { lte: now } });

export const getBlogPosts = (now = new Date()) =>
  db().blogPost.findMany({
    where: livePost(now),
    orderBy: { publishedAt: 'desc' },
    take: 60,
    select: { slug: true, title: true, excerpt: true, coverUrl: true, publishedAt: true },
  });

export const getBlogPost = cache((slug: string) =>
  db().blogPost.findFirst({
    where: { slug, ...livePost(new Date()) },
    include: { author: { select: { name: true } } },
  }),
);

export const getLookbook = () =>
  db().lookbookItem.findMany({
    where: { status: 'PUBLISHED' },
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
    select: { slug: true, title: true, vehicle: true, coverUrl: true, description: true },
  });

export const getLookbookItem = cache((slug: string) =>
  db().lookbookItem.findFirst({
    where: { slug, status: 'PUBLISHED' },
    include: {
      products: {
        where: { product: { status: 'ACTIVE', deletedAt: null } },
        include: {
          product: {
            select: {
              slug: true,
              name: true,
              images: { take: 1, orderBy: { sortOrder: 'asc' }, select: { url: true, alt: true } },
              variants: {
                take: 1,
                orderBy: { pricePaisa: 'asc' },
                where: { isActive: true },
                select: { pricePaisa: true },
              },
            },
          },
        },
      },
    },
  }),
);

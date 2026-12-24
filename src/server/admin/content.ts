import 'server-only';
import type { z } from 'zod';
import type { Prisma } from '@/generated/prisma/client';
import { type AboutContent, type HomeContent, type PolicySlug, POLICIES } from '@/lib/content';
import { cleanRichText } from '@/lib/rich-text';
import type {
  blogSchema,
  lookbookSchema,
  offeringSchema,
  packageSchema,
  promoSchema,
  serviceSchema,
  testimonialSchema,
} from '@/schemas/admin-content';
import type { faqSchema } from '@/lib/content';
import { db } from '../db';
import { logActivity } from './activity';
import type { StaffActor } from './orders';

type Tx = Prisma.TransactionClient;
const json = (value: unknown) => value as Prisma.InputJsonValue;

/** Runs a save and its log line in one transaction. */
const logged = <T>(work: (tx: Tx) => Promise<T>) => db().$transaction(work);

/* ---------- Home, about and policies (one row each) ---------- */

async function saveBlock(
  key: string,
  type: string,
  values: { title?: string | null; data: unknown; isPublished: boolean },
  actor: StaffActor,
) {
  await logged(async (tx) => {
    const before = await tx.contentBlock.findUnique({ where: { key } });
    const after = await tx.contentBlock.upsert({
      where: { key },
      create: {
        key,
        type,
        title: values.title ?? null,
        data: json(values.data),
        isPublished: values.isPublished,
      },
      update: { title: values.title ?? null, data: json(values.data), isPublished: values.isPublished },
    });
    await logActivity(
      {
        userId: actor.userId,
        action: before ? 'update' : 'create',
        entity: 'content',
        entityId: key,
        ...(before
          ? { before: { title: before.title, data: before.data, isPublished: before.isPublished } }
          : { details: { name: key } }),
        ...(before
          ? { after: { title: after.title, data: after.data, isPublished: after.isPublished } }
          : {}),
      },
      tx,
    );
  });
}

export const saveHome = (data: HomeContent, actor: StaffActor) =>
  saveBlock('home', 'home', { data, isPublished: true }, actor);

export const saveAbout = (data: AboutContent, actor: StaffActor) =>
  saveBlock('about', 'about', { data, isPublished: true }, actor);

export async function listPolicies() {
  const rows = await db().contentBlock.findMany({ where: { type: 'policy' } });
  const byKey = new Map(rows.map((row) => [row.key, row]));
  return POLICIES.map((policy) => {
    const row = byKey.get(`policy:${policy.slug}`);
    return {
      ...policy,
      saved: Boolean(row),
      isPublished: row?.isPublished ?? false,
      updatedAt: row?.updatedAt ?? null,
    };
  });
}

export const getPolicyBlock = (slug: PolicySlug) =>
  db().contentBlock.findUnique({ where: { key: `policy:${slug}` } });

export const savePolicy = (
  slug: PolicySlug,
  values: { title: string; body: unknown; isPublished: boolean },
  actor: StaffActor,
) =>
  saveBlock(
    `policy:${slug}`,
    'policy',
    { title: values.title, data: { body: cleanRichText(values.body) }, isPublished: values.isPublished },
    actor,
  );

/* ---------- Promo banners ---------- */

export const listPromos = () =>
  db().contentBlock.findMany({
    where: { type: 'promo' },
    orderBy: [{ sortOrder: 'asc' }, { updatedAt: 'desc' }],
  });

export async function savePromo(id: string | null, data: z.output<typeof promoSchema>, actor: StaffActor) {
  const values = {
    title: data.title,
    data: json({ text: data.text, linkLabel: data.linkLabel, linkHref: data.linkHref }),
    startsAt: data.startsAt,
    endsAt: data.endsAt,
    isPublished: data.isPublished,
    sortOrder: data.sortOrder,
  };
  await logged(async (tx) => {
    if (!id) {
      const created = await tx.contentBlock.create({
        data: { ...values, type: 'promo', key: `promo:${crypto.randomUUID()}` },
      });
      await logActivity(
        {
          userId: actor.userId,
          action: 'create',
          entity: 'promo',
          entityId: created.id,
          details: { name: data.title },
        },
        tx,
      );
      return;
    }
    const before = await tx.contentBlock.findFirstOrThrow({ where: { id, type: 'promo' } });
    const after = await tx.contentBlock.update({ where: { id }, data: values });
    await logActivity(
      { userId: actor.userId, action: 'update', entity: 'promo', entityId: id, before, after },
      tx,
    );
  });
}

export const deletePromo = (id: string, actor: StaffActor) =>
  logged(async (tx) => {
    const row = await tx.contentBlock.delete({ where: { id } });
    await logActivity(
      { userId: actor.userId, action: 'delete', entity: 'promo', entityId: id, details: { name: row.title } },
      tx,
    );
  });

/* ---------- Testimonials ---------- */

export const listTestimonials = () =>
  db().testimonial.findMany({ orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }] });

export async function saveTestimonial(
  id: string | null,
  data: z.output<typeof testimonialSchema>,
  actor: StaffActor,
) {
  const values = {
    name: data.name,
    city: data.city || null,
    vehicle: data.vehicle || null,
    quote: data.quote,
    rating: data.rating ? Number(data.rating) : null,
    isPublished: data.isPublished,
    sortOrder: data.sortOrder,
  };
  await logged(async (tx) => {
    if (!id) {
      const created = await tx.testimonial.create({ data: values });
      await logActivity(
        {
          userId: actor.userId,
          action: 'create',
          entity: 'testimonial',
          entityId: created.id,
          details: { name: data.name },
        },
        tx,
      );
      return;
    }
    const before = await tx.testimonial.findUniqueOrThrow({ where: { id } });
    const after = await tx.testimonial.update({ where: { id }, data: values });
    await logActivity(
      { userId: actor.userId, action: 'update', entity: 'testimonial', entityId: id, before, after },
      tx,
    );
  });
}

export const deleteTestimonial = (id: string, actor: StaffActor) =>
  logged(async (tx) => {
    const row = await tx.testimonial.delete({ where: { id } });
    await logActivity(
      {
        userId: actor.userId,
        action: 'delete',
        entity: 'testimonial',
        entityId: id,
        details: { name: row.name },
      },
      tx,
    );
  });

/* ---------- FAQs ---------- */

export const listFaqs = (topic?: string) =>
  db().faq.findMany({ where: topic ? { topic } : {}, orderBy: [{ topic: 'asc' }, { sortOrder: 'asc' }] });

export async function saveFaq(id: string | null, data: z.output<typeof faqSchema>, actor: StaffActor) {
  await logged(async (tx) => {
    if (!id) {
      const created = await tx.faq.create({ data });
      await logActivity(
        {
          userId: actor.userId,
          action: 'create',
          entity: 'faq',
          entityId: created.id,
          details: { name: data.question },
        },
        tx,
      );
      return;
    }
    const before = await tx.faq.findUniqueOrThrow({ where: { id } });
    const after = await tx.faq.update({ where: { id }, data });
    await logActivity(
      { userId: actor.userId, action: 'update', entity: 'faq', entityId: id, before, after },
      tx,
    );
  });
}

export const deleteFaq = (id: string, actor: StaffActor) =>
  logged(async (tx) => {
    const row = await tx.faq.delete({ where: { id } });
    await logActivity(
      {
        userId: actor.userId,
        action: 'delete',
        entity: 'faq',
        entityId: id,
        details: { name: row.question },
      },
      tx,
    );
    return row.topic;
  });

/* ---------- Lookbook ---------- */

export const listLookbookAdmin = () =>
  db().lookbookItem.findMany({
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
    select: { id: true, title: true, slug: true, vehicle: true, coverUrl: true, status: true, isDemo: true },
  });

export const getLookbookAdmin = (id: string) =>
  db().lookbookItem.findUnique({ where: { id }, include: { products: { select: { productId: true } } } });

/** Returns null when another look already has the address. */
export async function saveLookbook(
  id: string | null,
  data: z.output<typeof lookbookSchema>,
  actor: StaffActor,
) {
  const clash = await db().lookbookItem.findFirst({
    where: { slug: data.slug, ...(id ? { id: { not: id } } : {}) },
    select: { id: true },
  });
  if (clash) return null;
  const { productIds, ...rest } = data;
  const values = {
    ...rest,
    description: rest.description || null,
    vehicle: rest.vehicle || null,
    beforeUrl: rest.beforeUrl || null,
    mediaUrls: rest.mediaUrls.filter(Boolean),
  };
  return logged(async (tx) => {
    if (!id) {
      const created = await tx.lookbookItem.create({
        data: { ...values, products: { create: productIds.map((productId) => ({ productId })) } },
      });
      await logActivity(
        {
          userId: actor.userId,
          action: 'create',
          entity: 'lookbook',
          entityId: created.id,
          details: { name: data.title },
        },
        tx,
      );
      return created;
    }
    const before = await tx.lookbookItem.findUniqueOrThrow({ where: { id } });
    await tx.lookbookProduct.deleteMany({ where: { lookbookItemId: id } });
    const after = await tx.lookbookItem.update({
      where: { id },
      data: { ...values, products: { create: productIds.map((productId) => ({ productId })) } },
    });
    await logActivity(
      { userId: actor.userId, action: 'update', entity: 'lookbook', entityId: id, before, after },
      tx,
    );
    return after;
  });
}

export const deleteLookbook = (id: string, actor: StaffActor) =>
  logged(async (tx) => {
    const row = await tx.lookbookItem.delete({ where: { id } });
    await logActivity(
      {
        userId: actor.userId,
        action: 'delete',
        entity: 'lookbook',
        entityId: id,
        details: { name: row.title },
      },
      tx,
    );
    return row.slug;
  });

/* ---------- Blog ---------- */

export const listBlogAdmin = () =>
  db().blogPost.findMany({
    orderBy: [{ updatedAt: 'desc' }],
    select: { id: true, title: true, slug: true, status: true, publishedAt: true, updatedAt: true },
  });

export const getBlogAdmin = (id: string) => db().blogPost.findUnique({ where: { id } });

/** Returns null when another post already has the address. */
export async function saveBlogPost(id: string | null, data: z.output<typeof blogSchema>, actor: StaffActor) {
  const clash = await db().blogPost.findFirst({
    where: { slug: data.slug, ...(id ? { id: { not: id } } : {}) },
    select: { id: true },
  });
  if (clash) return null;
  const existing = id
    ? await db().blogPost.findUnique({ where: { id }, select: { publishedAt: true } })
    : null;
  const values = {
    title: data.title,
    slug: data.slug,
    excerpt: data.excerpt || null,
    body: json(cleanRichText(data.body) ?? { type: 'doc', content: [] }),
    coverUrl: data.coverUrl || null,
    seoTitle: data.seoTitle || null,
    seoDescription: data.seoDescription || null,
    status: data.status,
    // Publishing keeps the first publish time unless staff set another one.
    publishedAt:
      data.status === 'PUBLISHED'
        ? (data.publishedAt ?? existing?.publishedAt ?? new Date())
        : data.publishedAt,
  };
  return logged(async (tx) => {
    if (!id) {
      const created = await tx.blogPost.create({ data: { ...values, authorId: actor.userId } });
      await logActivity(
        {
          userId: actor.userId,
          action: 'create',
          entity: 'blog-post',
          entityId: created.id,
          details: { name: data.title },
        },
        tx,
      );
      return created;
    }
    const before = await tx.blogPost.findUniqueOrThrow({ where: { id } });
    const after = await tx.blogPost.update({ where: { id }, data: values });
    await logActivity(
      { userId: actor.userId, action: 'update', entity: 'blog-post', entityId: id, before, after },
      tx,
    );
    return after;
  });
}

export const deleteBlogPost = (id: string, actor: StaffActor) =>
  logged(async (tx) => {
    const row = await tx.blogPost.delete({ where: { id } });
    await logActivity(
      {
        userId: actor.userId,
        action: 'delete',
        entity: 'blog-post',
        entityId: id,
        details: { name: row.title },
      },
      tx,
    );
    return row.slug;
  });

/* ---------- Services ---------- */

export const listServicesAdmin = () =>
  db().service.findMany({
    orderBy: { sortOrder: 'asc' },
    select: {
      id: true,
      slug: true,
      name: true,
      isActive: true,
      fromPricePaisa: true,
      _count: { select: { packages: true } },
    },
  });

export const getServiceAdmin = (slug: string) =>
  db().service.findUnique({
    where: { slug },
    include: {
      packages: { orderBy: { sortOrder: 'asc' } },
      offerings: { orderBy: { sortOrder: 'asc' } },
    },
  });

export async function saveService(id: string, data: z.output<typeof serviceSchema>, actor: StaffActor) {
  await logged(async (tx) => {
    const before = await tx.service.findUniqueOrThrow({ where: { id } });
    const after = await tx.service.update({
      where: { id },
      data: {
        name: data.name,
        summary: data.summary || null,
        imageUrl: data.imageUrl || null,
        videoUrl: data.videoUrl || null,
        fromPricePaisa: data.fromPrice,
        durationMinutes: data.durationMinutes,
        isActive: data.isActive,
      },
    });
    await logActivity(
      { userId: actor.userId, action: 'update', entity: 'service', entityId: id, before, after },
      tx,
    );
  });
}

const lines = (text: string) =>
  text
    .split('\n')
    .map((item) => item.trim())
    .filter(Boolean);

export async function savePackage(
  serviceId: string,
  id: string | null,
  data: z.output<typeof packageSchema>,
  actor: StaffActor,
) {
  const values = {
    name: data.name,
    description: data.description || null,
    includes: lines(data.includes),
    oilBrands: data.oilBrands
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean),
    pricePaisa: data.price,
    durationMinutes: data.durationMinutes,
    isPopular: data.isPopular,
    isActive: data.isActive,
    sortOrder: data.sortOrder,
  };
  await logged(async (tx) => {
    if (!id) {
      const created = await tx.servicePackage.create({ data: { serviceId, ...values } });
      await logActivity(
        {
          userId: actor.userId,
          action: 'create',
          entity: 'service-package',
          entityId: created.id,
          details: { name: data.name },
        },
        tx,
      );
      return;
    }
    const before = await tx.servicePackage.findFirstOrThrow({ where: { id, serviceId } });
    const after = await tx.servicePackage.update({ where: { id }, data: values });
    await logActivity(
      { userId: actor.userId, action: 'update', entity: 'service-package', entityId: id, before, after },
      tx,
    );
  });
}

/** Packages already booked are hidden instead, so old bookings keep their package. */
export async function deletePackage(id: string, actor: StaffActor) {
  const row = await db().servicePackage.findUnique({
    where: { id },
    include: { _count: { select: { bookings: true } } },
  });
  if (!row) return;
  await logged(async (tx) => {
    if (row._count.bookings) await tx.servicePackage.update({ where: { id }, data: { isActive: false } });
    else await tx.servicePackage.delete({ where: { id } });
    await logActivity(
      {
        userId: actor.userId,
        action: row._count.bookings ? 'update' : 'delete',
        entity: 'service-package',
        entityId: id,
        details: { name: row.name, ...(row._count.bookings ? { hidden: true } : {}) },
      },
      tx,
    );
  });
}

export async function saveOffering(
  serviceId: string,
  id: string | null,
  data: z.output<typeof offeringSchema>,
  actor: StaffActor,
) {
  const values = { ...data, description: data.description || null };
  await logged(async (tx) => {
    if (!id) {
      const created = await tx.serviceOffering.create({ data: { serviceId, ...values } });
      await logActivity(
        {
          userId: actor.userId,
          action: 'create',
          entity: 'service-job',
          entityId: created.id,
          details: { name: data.name },
        },
        tx,
      );
      return;
    }
    const before = await tx.serviceOffering.findFirstOrThrow({ where: { id, serviceId } });
    const after = await tx.serviceOffering.update({ where: { id }, data: values });
    await logActivity(
      { userId: actor.userId, action: 'update', entity: 'service-job', entityId: id, before, after },
      tx,
    );
  });
}

export const deleteOffering = (id: string, actor: StaffActor) =>
  logged(async (tx) => {
    const row = await tx.serviceOffering.delete({ where: { id } });
    await logActivity(
      {
        userId: actor.userId,
        action: 'delete',
        entity: 'service-job',
        entityId: id,
        details: { name: row.name },
      },
      tx,
    );
  });

import 'server-only';
import type { CouponData } from '@/schemas/admin-money';
import { splitCities } from '@/schemas/admin-money';
import type { z } from 'zod';
import type {
  commerceSchema,
  paymentSettingsSchema,
  rateSchema,
  zoneSchema,
  accountSchema,
} from '@/schemas/admin-money';
import { PROVINCES } from '@/config/cities';
import { rupees } from '@/lib/money';
import { db } from '../db';
import { getSetting, saveSetting } from '../settings';
import { logActivity } from './activity';
import type { StaffActor } from './orders';

/* ---------- Coupons ---------- */

export async function listCoupons(show: 'active' | 'all' = 'all') {
  const now = new Date();
  const coupons = await db().coupon.findMany({
    orderBy: [{ isActive: 'desc' }, { createdAt: 'desc' }],
    where: show === 'active' ? { isActive: true, OR: [{ endsAt: null }, { endsAt: { gt: now } }] } : {},
  });
  return coupons;
}

export const getCoupon = (id: string) => db().coupon.findUnique({ where: { id } });

/** Every category, indented by depth, for pickers. */
export async function categoryOptions() {
  const categories = await db().category.findMany({
    orderBy: { path: 'asc' },
    select: { id: true, name: true, path: true },
  });
  return categories.map((category) => ({
    id: category.id,
    name: category.name,
    depth: category.path.split('/').length - 1,
  }));
}

/** Products that can still be sold, for pickers. */
export async function productOptions() {
  const products = await db().product.findMany({
    where: { deletedAt: null, status: { not: 'ARCHIVED' } },
    orderBy: { name: 'asc' },
    take: 3000,
    select: {
      id: true,
      name: true,
      variants: { take: 1, orderBy: { sortOrder: 'asc' }, select: { sku: true } },
    },
  });
  return products.map((product) => ({
    id: product.id,
    name: product.name,
    sku: product.variants[0]?.sku ?? '',
  }));
}

/** Categories and products a coupon can be limited to. */
export async function couponTargets() {
  const [categories, products] = await Promise.all([categoryOptions(), productOptions()]);
  return { categories, products };
}

const couponData = (data: CouponData) => ({
  code: data.code,
  description: data.description || null,
  type: data.type,
  value: data.value,
  minOrderPaisa: data.minOrder,
  maxDiscountPaisa: data.maxDiscount,
  usageLimit: data.usageLimit,
  perCustomerLimit: data.perCustomerLimit,
  startsAt: data.startsAt,
  endsAt: data.endsAt,
  isActive: data.isActive,
  categoryIds: data.categoryIds,
  productIds: data.productIds,
});

/** Saves a coupon. Returns null when another coupon already has the code. */
export async function saveCoupon(id: string | null, data: CouponData, actor: StaffActor) {
  const clash = await db().coupon.findFirst({
    where: { code: data.code, ...(id ? { id: { not: id } } : {}) },
    select: { id: true },
  });
  if (clash) return null;
  return db().$transaction(async (tx) => {
    if (!id) {
      const created = await tx.coupon.create({ data: couponData(data) });
      await logActivity(
        {
          userId: actor.userId,
          action: 'create',
          entity: 'coupon',
          entityId: created.id,
          details: { name: created.code },
        },
        tx,
      );
      return created;
    }
    const before = await tx.coupon.findUniqueOrThrow({ where: { id } });
    const updated = await tx.coupon.update({ where: { id }, data: couponData(data) });
    await logActivity(
      { userId: actor.userId, action: 'update', entity: 'coupon', entityId: id, before, after: updated },
      tx,
    );
    return updated;
  });
}

/** Used coupons are switched off, not deleted, so old orders keep their code. */
export async function deleteCoupon(id: string, actor: StaffActor) {
  const coupon = await db().coupon.findUnique({
    where: { id },
    include: { _count: { select: { orders: true } } },
  });
  if (!coupon) return 'missing' as const;
  await db().$transaction(async (tx) => {
    if (coupon._count.orders) await tx.coupon.update({ where: { id }, data: { isActive: false } });
    else await tx.coupon.delete({ where: { id } });
    await logActivity(
      {
        userId: actor.userId,
        action: coupon._count.orders ? 'update' : 'delete',
        entity: 'coupon',
        entityId: id,
        details: { name: coupon.code, ...(coupon._count.orders ? { switchedOff: true } : {}) },
      },
      tx,
    );
  });
  return coupon._count.orders ? ('switched-off' as const) : ('deleted' as const);
}

/* ---------- Shipping ---------- */

export const listZones = () =>
  db().shippingZone.findMany({
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    include: {
      rates: { orderBy: [{ minOrderPaisa: { sort: 'asc', nulls: 'first' } }, { pricePaisa: 'asc' }] },
    },
  });

type ZoneData = z.output<typeof zoneSchema>;

/** Only one zone is the default: marking one clears the others. */
export async function saveZone(id: string | null, data: ZoneData, actor: StaffActor) {
  const clash = await db().shippingZone.findFirst({
    where: { name: data.name, ...(id ? { id: { not: id } } : {}) },
    select: { id: true },
  });
  if (clash) return null;
  const values = { ...data, cities: splitCities(data.cities) };
  return db().$transaction(async (tx) => {
    if (values.isDefault)
      await tx.shippingZone.updateMany({ where: { isDefault: true }, data: { isDefault: false } });
    if (!id) {
      const created = await tx.shippingZone.create({ data: values });
      await logActivity(
        {
          userId: actor.userId,
          action: 'create',
          entity: 'shipping-zone',
          entityId: created.id,
          details: { name: created.name },
        },
        tx,
      );
      return created;
    }
    const before = await tx.shippingZone.findUniqueOrThrow({ where: { id } });
    const updated = await tx.shippingZone.update({ where: { id }, data: values });
    await logActivity(
      {
        userId: actor.userId,
        action: 'update',
        entity: 'shipping-zone',
        entityId: id,
        before,
        after: updated,
      },
      tx,
    );
    return updated;
  });
}

export async function deleteZone(id: string, actor: StaffActor) {
  await db().$transaction(async (tx) => {
    const zone = await tx.shippingZone.delete({ where: { id } });
    await logActivity(
      {
        userId: actor.userId,
        action: 'delete',
        entity: 'shipping-zone',
        entityId: id,
        details: { name: zone.name },
      },
      tx,
    );
  });
}

type RateData = z.output<typeof rateSchema>;

const rateValues = (data: RateData) => ({
  name: data.name,
  minOrderPaisa: data.minOrder,
  maxWeightGrams: data.maxWeight,
  pricePaisa: data.price,
  extraKgPaisa: data.extraKg ?? 0,
  freeAbovePaisa: data.freeAbove,
  minDays: data.minDays,
  maxDays: data.maxDays,
  isActive: data.isActive,
});

export async function saveRate(zoneId: string, id: string | null, data: RateData, actor: StaffActor) {
  return db().$transaction(async (tx) => {
    if (!id) {
      const created = await tx.shippingRate.create({ data: { zoneId, ...rateValues(data) } });
      await logActivity(
        {
          userId: actor.userId,
          action: 'create',
          entity: 'shipping-rate',
          entityId: created.id,
          details: { name: created.name },
        },
        tx,
      );
      return created;
    }
    const before = await tx.shippingRate.findFirstOrThrow({ where: { id, zoneId } });
    const updated = await tx.shippingRate.update({ where: { id }, data: rateValues(data) });
    await logActivity(
      {
        userId: actor.userId,
        action: 'update',
        entity: 'shipping-rate',
        entityId: id,
        before,
        after: updated,
      },
      tx,
    );
    return updated;
  });
}

/** Rates already used by orders are switched off, so those orders keep their delivery line. */
export async function deleteRate(id: string, actor: StaffActor) {
  const rate = await db().shippingRate.findUnique({
    where: { id },
    include: { _count: { select: { orders: true } } },
  });
  if (!rate) return;
  await db().$transaction(async (tx) => {
    if (rate._count.orders) await tx.shippingRate.update({ where: { id }, data: { isActive: false } });
    else await tx.shippingRate.delete({ where: { id } });
    await logActivity(
      {
        userId: actor.userId,
        action: rate._count.orders ? 'update' : 'delete',
        entity: 'shipping-rate',
        entityId: id,
        details: { name: rate.name, ...(rate._count.orders ? { switchedOff: true } : {}) },
      },
      tx,
    );
  });
}

/**
 * The usual Pakistan zones, added switched off with example rates, for the owner to check and switch on. Zones
 * that already exist by name are left alone.
 */
export async function addStandardZones(storeCity: string, actor: StaffActor) {
  const others = (list: readonly string[]) => list.filter((city) => city !== storeCity);
  const zones = [
    { name: 'Same city', cities: [storeCity], price: 150, free: 5000, days: [1, 2] },
    { name: 'Punjab', cities: others(PROVINCES.Punjab), price: 250, free: 10_000, days: [2, 4] },
    {
      name: 'Islamabad',
      cities: others(PROVINCES['Islamabad Capital Territory']),
      price: 250,
      free: 10_000,
      days: [2, 3],
    },
    { name: 'Sindh', cities: others(PROVINCES.Sindh), price: 300, free: 12_000, days: [3, 5] },
    { name: 'KPK', cities: others(PROVINCES['Khyber Pakhtunkhwa']), price: 300, free: 12_000, days: [3, 5] },
    { name: 'Balochistan', cities: others(PROVINCES.Balochistan), price: 400, free: 15_000, days: [4, 7] },
    {
      name: 'GB and AJK',
      cities: others([...PROVINCES['Gilgit-Baltistan'], ...PROVINCES['Azad Kashmir']]),
      price: 450,
      free: 15_000,
      days: [4, 8],
    },
    { name: 'Remote areas', cities: [], price: 500, free: null, days: [5, 10], isDefault: true },
  ];
  const existing = new Set(
    (await db().shippingZone.findMany({ select: { name: true } })).map(({ name }) => name),
  );
  const added: string[] = [];
  await db().$transaction(async (tx) => {
    const last = await tx.shippingZone.aggregate({ _max: { sortOrder: true } });
    let order = (last._max.sortOrder ?? 0) + 1;
    const hasDefault = await tx.shippingZone.count({ where: { isDefault: true } });
    for (const zone of zones) {
      if (existing.has(zone.name)) continue;
      await tx.shippingZone.create({
        data: {
          name: zone.name,
          cities: zone.cities,
          isDefault: Boolean(zone.isDefault) && !hasDefault,
          isActive: false,
          sortOrder: order++,
          rates: {
            create: {
              name: 'Courier',
              maxWeightGrams: 2000,
              pricePaisa: rupees(zone.price),
              extraKgPaisa: rupees(100),
              freeAbovePaisa: zone.free === null ? null : rupees(zone.free),
              minDays: zone.days[0]!,
              maxDays: zone.days[1]!,
            },
          },
        },
      });
      added.push(zone.name);
    }
    if (added.length)
      await logActivity(
        { userId: actor.userId, action: 'create', entity: 'shipping-zone', details: { added } },
        tx,
      );
  });
  return added;
}

export async function saveCommerce(data: z.output<typeof commerceSchema>, actor: StaffActor) {
  const before = await getSetting('commerce');
  await db().$transaction(async (tx) => {
    const after = await saveSetting(
      'commerce',
      {
        codFeePaisa: data.codFee,
        maxCodPaisa: data.maxCod,
        pickupEnabled: data.pickupEnabled,
        defaultItemGrams: data.defaultItemGrams,
      },
      tx,
    );
    await logActivity(
      { userId: actor.userId, action: 'update', entity: 'settings', entityId: 'commerce', before, after },
      tx,
    );
  });
}

/* ---------- Payments ---------- */

export const listAccounts = () =>
  db().paymentAccount.findMany({ orderBy: [{ method: 'asc' }, { sortOrder: 'asc' }] });

export async function savePaymentSettings(data: z.output<typeof paymentSettingsSchema>, actor: StaffActor) {
  const before = await getSetting('payments');
  await db().$transaction(async (tx) => {
    const after = await saveSetting('payments', data, tx);
    await logActivity(
      { userId: actor.userId, action: 'update', entity: 'settings', entityId: 'payments', before, after },
      tx,
    );
  });
}

export async function saveAccount(
  id: string | null,
  data: z.output<typeof accountSchema>,
  actor: StaffActor,
) {
  const values = {
    method: data.method,
    title: data.title,
    number: data.number.replace(/\s+/g, '').toUpperCase(),
    bankName: data.method === 'BANK_TRANSFER' ? data.bankName : null,
    isActive: data.isActive,
  };
  await db().$transaction(async (tx) => {
    if (!id) {
      const created = await tx.paymentAccount.create({ data: values });
      await logActivity(
        {
          userId: actor.userId,
          action: 'create',
          entity: 'payment-account',
          entityId: created.id,
          details: { name: created.title },
        },
        tx,
      );
      return;
    }
    const before = await tx.paymentAccount.findUniqueOrThrow({ where: { id } });
    const updated = await tx.paymentAccount.update({ where: { id }, data: values });
    await logActivity(
      {
        userId: actor.userId,
        action: 'update',
        entity: 'payment-account',
        entityId: id,
        before,
        after: updated,
      },
      tx,
    );
  });
}

export async function deleteAccount(id: string, actor: StaffActor) {
  await db().$transaction(async (tx) => {
    const account = await tx.paymentAccount.delete({ where: { id } });
    await logActivity(
      {
        userId: actor.userId,
        action: 'delete',
        entity: 'payment-account',
        entityId: id,
        details: { name: account.title },
      },
      tx,
    );
  });
}

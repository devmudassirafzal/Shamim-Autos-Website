'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { ALL_CITIES } from '@/config/cities';
import { type ActionResult, fieldProblem, invalid } from '@/lib/action-result';
import {
  type AccountInput,
  accountSchema,
  type CommerceInput,
  commerceSchema,
  type CouponInput,
  couponSchema,
  type PaymentSettingsInput,
  paymentSettingsSchema,
  type RateInput,
  rateSchema,
  type ZoneInput,
  zoneSchema,
} from '@/schemas/admin-money';
import {
  addStandardZones,
  deleteAccount,
  deleteCoupon,
  deleteRate,
  deleteZone,
  saveAccount,
  saveCommerce,
  saveCoupon,
  savePaymentSettings,
  saveRate,
  saveZone,
} from '@/server/admin/money';
import { withAdmin } from '@/server/admin/session';

const id = z.string().min(1).max(40);
const optionalId = id.nullable();

/** Prices on the shop change with these, so the cart and checkout read them fresh. */
const refresh = () => {
  revalidatePath('/admin', 'layout');
  revalidatePath('/', 'layout');
};

export async function couponAction(
  couponId: string | null,
  input: CouponInput,
): Promise<ActionResult<{ id: string }>> {
  return withAdmin('money', async (admin) => {
    const parsed = couponSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    if (!optionalId.safeParse(couponId).success) return { ok: false, message: 'That coupon was not found.' };
    const saved = await saveCoupon(couponId, parsed.data, admin);
    if (!saved) return fieldProblem('code', 'Another coupon already uses this code.');
    refresh();
    return { ok: true, id: saved.id };
  });
}

export async function deleteCouponAction(couponId: string): Promise<ActionResult<{ outcome: string }>> {
  return withAdmin('money', async (admin) => {
    if (!id.safeParse(couponId).success) return { ok: false, message: 'That coupon was not found.' };
    const outcome = await deleteCoupon(couponId, admin);
    if (outcome === 'missing') return { ok: false, message: 'That coupon was not found.' };
    refresh();
    return { ok: true, outcome };
  });
}

export async function zoneAction(zoneId: string | null, input: ZoneInput): Promise<ActionResult> {
  return withAdmin('money', async (admin) => {
    const parsed = zoneSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    if (!optionalId.safeParse(zoneId).success) return { ok: false, message: 'That zone was not found.' };
    if (!(await saveZone(zoneId, parsed.data, admin)))
      return fieldProblem('name', 'Another zone has this name.');
    refresh();
    return { ok: true };
  });
}

export async function deleteZoneAction(zoneId: string): Promise<ActionResult> {
  return withAdmin('money', async (admin) => {
    if (!id.safeParse(zoneId).success) return { ok: false, message: 'That zone was not found.' };
    await deleteZone(zoneId, admin);
    refresh();
    return { ok: true };
  });
}

export async function rateAction(
  zoneId: string,
  rateId: string | null,
  input: RateInput,
): Promise<ActionResult> {
  return withAdmin('money', async (admin) => {
    const parsed = rateSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    if (!id.safeParse(zoneId).success || !optionalId.safeParse(rateId).success)
      return { ok: false, message: 'That rate was not found.' };
    await saveRate(zoneId, rateId, parsed.data, admin);
    refresh();
    return { ok: true };
  });
}

export async function deleteRateAction(rateId: string): Promise<ActionResult> {
  return withAdmin('money', async (admin) => {
    if (!id.safeParse(rateId).success) return { ok: false, message: 'That rate was not found.' };
    await deleteRate(rateId, admin);
    refresh();
    return { ok: true };
  });
}

export async function standardZonesAction(storeCity: string): Promise<ActionResult<{ added: string[] }>> {
  return withAdmin('money', async (admin) => {
    if (!ALL_CITIES.includes(storeCity)) return fieldProblem('storeCity', 'Choose the city the shop is in.');
    const added = await addStandardZones(storeCity, admin);
    refresh();
    return { ok: true, added };
  });
}

export async function commerceAction(input: CommerceInput): Promise<ActionResult> {
  return withAdmin('money', async (admin) => {
    const parsed = commerceSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    await saveCommerce(parsed.data, admin);
    refresh();
    return { ok: true };
  });
}

export async function paymentSettingsAction(input: PaymentSettingsInput): Promise<ActionResult> {
  return withAdmin('money', async (admin) => {
    const parsed = paymentSettingsSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    if (!Object.values(parsed.data).some((method) => method.enabled))
      return { ok: false, message: 'Keep at least one way to pay switched on.' };
    await savePaymentSettings(parsed.data, admin);
    refresh();
    return { ok: true };
  });
}

export async function accountAction(accountId: string | null, input: AccountInput): Promise<ActionResult> {
  return withAdmin('money', async (admin) => {
    const parsed = accountSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    if (!optionalId.safeParse(accountId).success)
      return { ok: false, message: 'That account was not found.' };
    await saveAccount(accountId, parsed.data, admin);
    refresh();
    return { ok: true };
  });
}

export async function deleteAccountAction(accountId: string): Promise<ActionResult> {
  return withAdmin('money', async (admin) => {
    if (!id.safeParse(accountId).success) return { ok: false, message: 'That account was not found.' };
    await deleteAccount(accountId, admin);
    refresh();
    return { ok: true };
  });
}

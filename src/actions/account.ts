'use server';

import { compare, hash } from 'bcryptjs';
import { revalidatePath } from 'next/cache';
import { OTHER_CITY, provinceOf } from '@/config/cities';
import { type ActionResult, invalid, SERVER_PROBLEM, TOO_MANY } from '@/lib/action-result';
import { changePasswordSchema, profileSchema, savedAddressSchema, vehicleSchema } from '@/schemas/account';
import { startSession } from '@/server/auth';
import { db } from '@/server/db';
import { addGarageCar } from '@/server/garage';
import { allowRequest } from '@/server/rate-limit';
import { getAccount, type SignedIn } from '@/server/session';
import { checkKey } from '@/server/signed-keys';

/** Runs an action for the signed-in customer: checks the session and the limit, and reports problems kindly. */
async function forAccount(run: (account: SignedIn) => Promise<ActionResult>): Promise<ActionResult> {
  try {
    const account = await getAccount();
    if (!account) return { ok: false, message: 'You were signed out. Please sign in again.' };
    if (!(await allowRequest('account', account.userId))) return TOO_MANY;
    const result = await run(account);
    if (result.ok) revalidatePath('/account', 'layout');
    return result;
  } catch (error) {
    console.error('Account change failed', error);
    return SERVER_PROBLEM;
  }
}

const NOT_FOUND = { ok: false, message: 'That was already removed. Please reload the page.' } as const;

/* Addresses */

export async function saveAddress(id: string | null, input: unknown): Promise<ActionResult> {
  const parsed = savedAddressSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const { label, name, phone, address, landmark, city, town, isDefault } = parsed.data;
  return forAccount(({ customerId }) =>
    db().$transaction(async (tx) => {
      const others = await tx.address.count({ where: { customerId, NOT: { id: id ?? '' } } });
      if (!id && others >= 20) return { ok: false, message: 'You can save up to 20 addresses.' } as const;
      const data = {
        label: label || null,
        recipient: name,
        phone,
        line1: address,
        landmark: landmark || null,
        city: city === OTHER_CITY ? town : city,
        province: provinceOf(city) ?? '',
        // The only address is always the default one.
        isDefault: isDefault || others === 0,
      };
      if (data.isDefault) await tx.address.updateMany({ where: { customerId }, data: { isDefault: false } });
      if (!id) await tx.address.create({ data: { ...data, customerId } });
      else if (!(await tx.address.updateMany({ where: { id, customerId }, data })).count) return NOT_FOUND;
      return { ok: true } as const;
    }),
  );
}

export async function deleteAddress(id: string): Promise<ActionResult> {
  return forAccount(({ customerId }) =>
    db().$transaction(async (tx) => {
      const address = await tx.address.findFirst({ where: { id: String(id), customerId } });
      if (!address) return NOT_FOUND;
      await tx.address.delete({ where: { id: address.id } });
      const next = address.isDefault
        ? await tx.address.findFirst({
            where: { customerId },
            orderBy: { createdAt: 'desc' },
            select: { id: true },
          })
        : null;
      if (next) await tx.address.update({ where: { id: next.id }, data: { isDefault: true } });
      return { ok: true } as const;
    }),
  );
}

/* My garage */

export async function addToGarage(input: unknown): Promise<ActionResult> {
  const parsed = vehicleSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  return forAccount(({ customerId }) => addGarageCar(customerId, parsed.data));
}

export async function setDefaultCar(id: string): Promise<ActionResult> {
  return forAccount(({ customerId }) =>
    db().$transaction(async (tx) => {
      const car = await tx.garageVehicle.findFirst({ where: { id: String(id), customerId } });
      if (!car) return NOT_FOUND;
      await tx.garageVehicle.updateMany({ where: { customerId }, data: { isPrimary: false } });
      await tx.garageVehicle.update({ where: { id: car.id }, data: { isPrimary: true } });
      return { ok: true } as const;
    }),
  );
}

export async function removeFromGarage(id: string): Promise<ActionResult> {
  return forAccount(({ customerId }) =>
    db().$transaction(async (tx) => {
      const car = await tx.garageVehicle.findFirst({ where: { id: String(id), customerId } });
      if (!car) return NOT_FOUND;
      await tx.garageVehicle.delete({ where: { id: car.id } });
      const next = car.isPrimary
        ? await tx.garageVehicle.findFirst({ where: { customerId }, orderBy: { createdAt: 'desc' } })
        : null;
      if (next) await tx.garageVehicle.update({ where: { id: next.id }, data: { isPrimary: true } });
      return { ok: true } as const;
    }),
  );
}

/* Profile */

async function passwordIsRight(userId: string, password: string) {
  const user = await db().user.findUniqueOrThrow({ where: { id: userId }, select: { passwordHash: true } });
  return compare(password, user.passwordHash ?? '');
}

export async function saveProfile(input: unknown): Promise<ActionResult> {
  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const { name, phone, password } = parsed.data;
  const email = parsed.data.email || null;
  return forAccount(async (account) => {
    // These two open the account, so changing them needs the password.
    if (phone !== account.phone || email !== account.email) {
      if (!(await allowRequest('login', account.userId))) return TOO_MANY;
      if (!(await passwordIsRight(account.userId, password))) {
        const message = password
          ? 'That password is not right.'
          : 'Enter your password to change your mobile or email.';
        return { ok: false, message, fields: { password: message } };
      }
      const taken = await db().user.findFirst({
        where: { id: { not: account.userId }, OR: [{ phone }, ...(email ? [{ email }] : [])] },
        select: { phone: true },
      });
      if (taken) {
        const field = taken.phone === phone ? 'phone' : 'email';
        const message = `Another account uses this ${field === 'phone' ? 'mobile number' : 'email'}.`;
        return { ok: false, message, fields: { [field]: message } };
      }
    }
    await db().$transaction([
      db().user.update({ where: { id: account.userId }, data: { name, phone, email } }),
      db().customer.update({ where: { id: account.customerId }, data: { name, phone, email } }),
    ]);
    return { ok: true };
  });
}

export async function changePassword(input: unknown): Promise<ActionResult> {
  const parsed = changePasswordSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const { current, password } = parsed.data;
  return forAccount(async (account) => {
    if (!(await allowRequest('login', account.userId))) return TOO_MANY;
    if (!(await passwordIsRight(account.userId, current)))
      return {
        ok: false,
        message: 'That password is not right.',
        fields: { current: 'That password is not right.' },
      };
    // Signs out every other device. This one gets a new session.
    const user = await db().user.update({
      where: { id: account.userId },
      data: { passwordHash: await hash(password, 12), sessionVersion: { increment: 1 } },
      select: { phone: true, email: true },
    });
    return startSession((user.phone ?? user.email)!, password);
  });
}

/* Orders */

/** Adds a guest order to the account. Only with its private link, which only the buyer was given. */
export async function saveOrderToAccount(number: string, key: string): Promise<ActionResult> {
  return forAccount(async ({ customerId }) => {
    const order = await db().order.findFirst({
      where: { number: String(number), deletedAt: null },
      select: { id: true, customer: { select: { userId: true } } },
    });
    if (!order || !checkKey('order', order.id, key))
      return { ok: false, message: 'That order was not found.' };
    if (order.customer?.userId) return { ok: false, message: 'This order already belongs to an account.' };
    await db().order.update({ where: { id: order.id }, data: { customerId } });
    return { ok: true };
  });
}

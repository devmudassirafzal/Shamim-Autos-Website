'use server';

import { cookies } from 'next/headers';
import { parseVehicleCookie, VEHICLE_COOKIE } from '@/lib/vehicle';
import { type SavedLists, syncSchema } from '@/schemas/account';
import { db } from '@/server/db';
import { addGarageCar } from '@/server/garage';
import { getAccount } from '@/server/session';

/** Drops ids that are no longer in the shop, which would otherwise make the save fail. */
async function known({ cart, wishlist }: SavedLists): Promise<SavedLists> {
  const [variants, products] = await Promise.all([
    db().productVariant.findMany({
      where: { id: { in: cart.map((line) => line.variantId) } },
      select: { id: true },
    }),
    db().product.findMany({ where: { id: { in: wishlist }, deletedAt: null }, select: { id: true } }),
  ]);
  const variantIds = new Set(variants.map((row) => row.id));
  const productIds = new Set(products.map((row) => row.id));
  return {
    cart: cart.filter((line) => variantIds.has(line.variantId)),
    wishlist: wishlist.filter((id) => productIds.has(id)),
  };
}

async function save(customerId: string, lists: SavedLists) {
  const { id: cartId } = await db().cart.upsert({
    where: { customerId },
    create: { customerId },
    update: {},
    select: { id: true },
  });
  await db().$transaction([
    db().cartItem.deleteMany({ where: { cartId } }),
    db().cartItem.createMany({ data: lists.cart.map((line) => ({ cartId, ...line })), skipDuplicates: true }),
    db().wishlistItem.deleteMany({ where: { customerId, productId: { notIn: lists.wishlist } } }),
    db().wishlistItem.createMany({
      data: lists.wishlist.map((productId) => ({ customerId, productId })),
      skipDuplicates: true,
    }),
  ]);
}

/** On sign-in: joins the browser's cart and wishlist with the saved ones. The larger quantity wins, so nothing doubles. */
export async function mergeSavedLists(input: unknown): Promise<SavedLists | null> {
  const parsed = syncSchema.safeParse(input);
  const account = await getAccount();
  if (!parsed.success || !account) return null;
  const { customerId } = account;
  const [mine, saved, savedWishlist] = await Promise.all([
    known(parsed.data),
    db().cartItem.findMany({ where: { cart: { customerId } }, select: { variantId: true, quantity: true } }),
    db().wishlistItem.findMany({
      where: { customerId },
      orderBy: { createdAt: 'desc' },
      select: { productId: true },
    }),
  ]);
  const cart = new Map(saved.map((line) => [line.variantId, line.quantity]));
  for (const line of mine.cart)
    cart.set(line.variantId, Math.max(cart.get(line.variantId) ?? 0, line.quantity));
  const merged: SavedLists = {
    cart: [...cart].map(([variantId, quantity]) => ({ variantId, quantity })),
    wishlist: [...new Set([...mine.wishlist, ...savedWishlist.map((row) => row.productId)])],
  };
  await save(customerId, merged);

  // The car chosen before signing in becomes the first one in the garage.
  const car = parseVehicleCookie(encodeURIComponent((await cookies()).get(VEHICLE_COOKIE)?.value ?? ''));
  if (car && !(await db().garageVehicle.count({ where: { customerId } })))
    await addGarageCar(customerId, car);
  return merged;
}

/** Keeps the saved copy equal to the browser's after each change. */
export async function saveLists(input: unknown): Promise<void> {
  const parsed = syncSchema.safeParse(input);
  const account = await getAccount();
  if (parsed.success && account) await save(account.customerId, await known(parsed.data));
}

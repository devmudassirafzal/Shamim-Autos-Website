import 'server-only';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { auth } from './auth';
import { db } from './db';

const accountSelect = {
  id: true,
  name: true,
  email: true,
  phone: true,
  role: true,
  isActive: true,
  sessionVersion: true,
  customer: { select: { id: true } },
} as const;

/**
 * The signed-in person, checked against the database once per request, so a closed account
 * or a changed password signs them out at once. Reading it makes a page dynamic.
 */
export const getAccount = cache(async () => {
  if (!process.env.AUTH_SECRET) return null;
  const session = (await auth()) as { user?: { id?: string }; version?: number } | null;
  if (!session?.user?.id) return null;
  const user = await db().user.findUnique({ where: { id: session.user.id }, select: accountSelect });
  if (!user?.isActive || user.sessionVersion !== session.version) return null;

  // Staff accounts have no customer record until they open the shop's account pages.
  const customer =
    user.customer ??
    (await db().customer.upsert({
      where: { userId: user.id },
      create: { userId: user.id, name: user.name ?? 'Customer', phone: user.phone ?? '', email: user.email },
      update: {},
      select: { id: true },
    }));
  return {
    userId: user.id,
    customerId: customer.id,
    name: user.name ?? '',
    email: user.email,
    phone: user.phone,
    role: user.role,
  };
});

export type SignedIn = NonNullable<Awaited<ReturnType<typeof getAccount>>>;

/** For account pages: sends everyone else to sign in, then back to `next`. */
export async function requireAccount(next: string): Promise<SignedIn> {
  return (await getAccount()) ?? redirect(`/sign-in?next=${encodeURIComponent(next)}`);
}

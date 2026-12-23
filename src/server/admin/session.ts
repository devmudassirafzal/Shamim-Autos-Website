import 'server-only';
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { cookies, headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { cache } from 'react';
import { SERVER_PROBLEM, type ActionResult } from '@/lib/action-result';
import { type Area, can, isStaffRole, type StaffRole } from '@/lib/admin-roles';
import { db } from '../db';
import { getSetting } from '../settings';

// Staff sign in at /admin/login with a session of their own, apart from the shop's customer sign-in.
// The cookie holds a random token. Only its hash is stored, so a copy of the database cannot be used to
// sign in. Sessions end after a while without use and after a fixed number of hours in any case.

const secure = process.env.NODE_ENV === 'production';
/** `__Host-` makes the browser refuse the cookie unless it is secure, for this host only and for every path. */
export const ADMIN_COOKIE = secure ? '__Host-sa-admin' : 'sa-admin';
/** Between the password and the code from the authenticator app. */
const STEP_COOKIE = secure ? '__Host-sa-admin-step' : 'sa-admin-step';
const STEP_MINUTES = 5;
/** The last-seen time is saved at most this often, so every click is not a database write. */
const TOUCH_MS = 60_000;

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

export type Admin = {
  userId: string;
  sessionId: string;
  name: string;
  email: string | null;
  role: StaffRole;
  totpEnabled: boolean;
  idleMinutes: number;
};

/** The signed-in staff member, or null. Checked against the database once per request. */
export const getAdmin = cache(async (): Promise<Admin | null> => {
  const token = (await cookies()).get(ADMIN_COOKIE)?.value;
  if (!token) return null;
  const session = await db().adminSession.findUnique({
    where: { tokenHash: hashToken(token) },
    select: {
      id: true,
      lastSeenAt: true,
      expiresAt: true,
      user: {
        select: { id: true, name: true, email: true, role: true, isActive: true, totpEnabledAt: true },
      },
    },
  });
  if (!session) return null;
  const { idleMinutes } = await getSetting('admin');
  const now = Date.now();
  const { user } = session;
  if (
    session.expiresAt.getTime() <= now ||
    session.lastSeenAt.getTime() + idleMinutes * 60_000 <= now ||
    !user.isActive ||
    !isStaffRole(user.role)
  ) {
    await db().adminSession.deleteMany({ where: { id: session.id } });
    return null;
  }
  if (now - session.lastSeenAt.getTime() > TOUCH_MS)
    await db().adminSession.update({ where: { id: session.id }, data: { lastSeenAt: new Date(now) } });
  return {
    userId: user.id,
    sessionId: session.id,
    name: user.name ?? 'Staff',
    email: user.email,
    role: user.role,
    totpEnabled: Boolean(user.totpEnabledAt),
    idleMinutes,
  };
});

/**
 * For admin pages: sends people who are not signed in to the login page, and answers "not found" to staff
 * whose role does not cover `area`, so pages they cannot use do not even show they exist.
 */
export async function requireAdmin(area: Area = 'dashboard', next?: string): Promise<Admin> {
  const admin = await getAdmin();
  if (!admin) redirect(next ? `/admin/login?next=${encodeURIComponent(next)}` : '/admin/login');
  if (!can(admin.role, area)) notFound();
  return admin;
}

export const SIGNED_OUT = {
  ok: false,
  message: 'You have been signed out. Sign in again to continue.',
} as const;
export const NO_ACCESS = { ok: false, message: 'Your role does not allow this.' } as const;

type Failure = { ok: false; message: string };

/** Every admin server action runs through this: it checks the session and the role on the server. */
export async function withAdmin<R extends ActionResult>(
  area: Area,
  run: (admin: Admin) => Promise<R>,
): Promise<R | Failure> {
  const admin = await getAdmin();
  if (!admin) return SIGNED_OUT;
  if (!can(admin.role, area)) return NO_ACCESS;
  try {
    return await run(admin);
  } catch (error) {
    console.error('Admin action failed', error);
    return SERVER_PROBLEM;
  }
}

export async function startAdminSession(userId: string) {
  const token = randomBytes(32).toString('base64url');
  const { maxHours } = await getSetting('admin');
  const head = await headers();
  const now = new Date();
  await db().$transaction([
    db().adminSession.create({
      data: {
        tokenHash: hashToken(token),
        userId,
        expiresAt: new Date(now.getTime() + maxHours * 3_600_000),
        ip: head.get('x-forwarded-for')?.split(',')[0]?.trim().slice(0, 64) ?? null,
        userAgent: head.get('user-agent')?.slice(0, 200) ?? null,
      },
    }),
    db().user.update({ where: { id: userId }, data: { lastLoginAt: now } }),
    // Sessions that are over are cleared on every sign-in, so the table stays small.
    db().adminSession.deleteMany({ where: { expiresAt: { lt: now } } }),
  ]);
  const jar = await cookies();
  jar.delete(STEP_COOKIE);
  jar.set(ADMIN_COOKIE, token, {
    httpOnly: true,
    secure,
    sameSite: 'strict',
    path: '/',
    maxAge: maxHours * 3600,
  });
}

export async function endAdminSession() {
  const jar = await cookies();
  const token = jar.get(ADMIN_COOKIE)?.value;
  if (token) await db().adminSession.deleteMany({ where: { tokenHash: hashToken(token) } });
  jar.delete(ADMIN_COOKIE);
}

const stepSignature = (userId: string, expires: number) => {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error('AUTH_SECRET is not set. See .env.example.');
  return createHmac('sha256', secret).update(`admin-step:${userId}:${expires}`).digest('base64url');
};

/** Remembers, for a few minutes, that the password was right and the code is still to come. */
export async function startCodeStep(userId: string) {
  const expires = Date.now() + STEP_MINUTES * 60_000;
  (await cookies()).set(STEP_COOKIE, `${userId}.${expires}.${stepSignature(userId, expires)}`, {
    httpOnly: true,
    secure,
    sameSite: 'strict',
    path: '/',
    maxAge: STEP_MINUTES * 60,
  });
}

/** The person whose password was right, if the step has not run out. */
export async function codeStepUser(): Promise<string | null> {
  const [userId, expires, signature] = (await cookies()).get(STEP_COOKIE)?.value.split('.') ?? [];
  if (!userId || !expires || !signature || Number(expires) < Date.now()) return null;
  const expected = Buffer.from(stepSignature(userId, Number(expires)));
  const given = Buffer.from(signature);
  return given.length === expected.length && timingSafeEqual(given, expected) ? userId : null;
}

import 'server-only';
import { randomInt } from 'node:crypto';
import { hash } from 'bcryptjs';
import type { z } from 'zod';
import type { StaffRole } from '@/lib/admin-roles';
import type { newStaffSchema } from '@/schemas/admin-staff';
import { db } from '../db';
import { logActivity } from './activity';
import type { StaffActor } from './orders';

const STAFF_ROLES: StaffRole[] = ['OWNER', 'MANAGER', 'STAFF'];

export const listStaff = () =>
  db().user.findMany({
    where: { role: { in: STAFF_ROLES } },
    orderBy: [{ isActive: 'desc' }, { role: 'asc' }, { name: 'asc' }],
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      isActive: true,
      lastLoginAt: true,
      totpEnabledAt: true,
      createdAt: true,
    },
  });

// No 0/O or 1/l/I, so it can be read out or copied by hand without mistakes.
const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';

/** A one-time password like "kq7m-3xpa-9tzw", shown once to the owner. */
export const temporaryPassword = () =>
  Array.from({ length: 3 }, () =>
    Array.from({ length: 4 }, () => ALPHABET[randomInt(ALPHABET.length)]).join(''),
  ).join('-');

type Refusal = { ok: false; message: string };

export async function createStaff(
  data: z.output<typeof newStaffSchema>,
  actor: StaffActor,
): Promise<{ ok: true; password: string } | Refusal> {
  const existing = await db().user.findUnique({ where: { email: data.email }, select: { role: true } });
  if (existing)
    return {
      ok: false,
      message:
        existing.role === 'CUSTOMER'
          ? 'That email already has a customer account. Use another email for the staff sign-in.'
          : 'That email already has a staff account.',
    };
  const password = temporaryPassword();
  await db().$transaction(async (tx) => {
    const user = await tx.user.create({
      data: { name: data.name, email: data.email, role: data.role, passwordHash: await hash(password, 12) },
    });
    await logActivity(
      {
        userId: actor.userId,
        action: 'create',
        entity: 'staff',
        entityId: user.id,
        details: { name: data.name, role: data.role },
      },
      tx,
    );
  });
  return { ok: true, password };
}

/** An owner can never remove the last active owner, so the shop is never locked out of its own admin. */
async function leavesNoOwner(userId: string) {
  const owners = await db().user.count({ where: { role: 'OWNER', isActive: true, id: { not: userId } } });
  return owners === 0;
}

async function staffMember(id: string) {
  const user = await db().user.findUnique({
    where: { id },
    select: { id: true, name: true, role: true, isActive: true },
  });
  return user && STAFF_ROLES.includes(user.role as StaffRole) ? user : null;
}

export async function changeStaffRole(
  id: string,
  role: StaffRole,
  actor: StaffActor,
): Promise<{ ok: true } | Refusal> {
  const user = await staffMember(id);
  if (!user) return { ok: false, message: 'That staff member was not found.' };
  if (user.role === role) return { ok: true };
  if (id === actor.userId) return { ok: false, message: 'Ask another owner to change your own role.' };
  if (user.role === 'OWNER' && (await leavesNoOwner(id)))
    return { ok: false, message: 'Keep at least one active owner.' };
  await db().$transaction(async (tx) => {
    await tx.user.update({ where: { id }, data: { role } });
    await logActivity(
      {
        userId: actor.userId,
        action: 'update',
        entity: 'staff',
        entityId: id,
        before: { role: user.role },
        after: { role },
      },
      tx,
    );
  });
  return { ok: true };
}

/** Switching someone off signs them out at once: their admin sessions are deleted. */
export async function setStaffActive(
  id: string,
  active: boolean,
  actor: StaffActor,
): Promise<{ ok: true } | Refusal> {
  const user = await staffMember(id);
  if (!user) return { ok: false, message: 'That staff member was not found.' };
  if (user.isActive === active) return { ok: true };
  if (!active && id === actor.userId)
    return { ok: false, message: 'You cannot switch off your own account.' };
  if (!active && user.role === 'OWNER' && (await leavesNoOwner(id)))
    return { ok: false, message: 'Keep at least one active owner.' };
  await db().$transaction(async (tx) => {
    await tx.user.update({
      where: { id },
      data: { isActive: active, ...(active ? {} : { sessionVersion: { increment: 1 } }) },
    });
    if (!active) await tx.adminSession.deleteMany({ where: { userId: id } });
    await logActivity(
      {
        userId: actor.userId,
        action: 'update',
        entity: 'staff',
        entityId: id,
        before: { isActive: user.isActive },
        after: { isActive: active },
      },
      tx,
    );
  });
  return { ok: true };
}

/** A new one-time password, shown once. Signs the person out everywhere. */
export async function resetStaffPassword(
  id: string,
  actor: StaffActor,
): Promise<{ ok: true; password: string } | Refusal> {
  const user = await staffMember(id);
  if (!user) return { ok: false, message: 'That staff member was not found.' };
  if (id === actor.userId) return { ok: false, message: 'Change your own password under My account.' };
  const password = temporaryPassword();
  await db().$transaction(async (tx) => {
    await tx.user.update({
      where: { id },
      data: { passwordHash: await hash(password, 12), sessionVersion: { increment: 1 } },
    });
    await tx.adminSession.deleteMany({ where: { userId: id } });
    await logActivity(
      {
        userId: actor.userId,
        action: 'update',
        entity: 'staff',
        entityId: id,
        details: { password: 'reset' },
      },
      tx,
    );
  });
  return { ok: true, password };
}

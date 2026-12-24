'use server';

import { compare, hash } from 'bcryptjs';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { type ActionResult, invalid, TOO_MANY } from '@/lib/action-result';
import {
  type NewStaffInput,
  newStaffSchema,
  type PasswordInput,
  passwordSchema,
  staffRole,
} from '@/schemas/admin-staff';
import { logActivity } from '@/server/admin/activity';
import { withAdmin } from '@/server/admin/session';
import { changeStaffRole, createStaff, resetStaffPassword, setStaffActive } from '@/server/admin/staff';
import { db } from '@/server/db';
import { allowRequest } from '@/server/rate-limit';

const id = z.cuid();
const refresh = () => revalidatePath('/admin/staff');

export async function addStaffAction(input: NewStaffInput): Promise<ActionResult<{ password: string }>> {
  return withAdmin('settings', async (admin) => {
    const parsed = newStaffSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    const result = await createStaff(parsed.data, admin);
    if (result.ok) refresh();
    return result;
  });
}

export async function staffRoleAction(userId: string, role: string): Promise<ActionResult> {
  return withAdmin('settings', async (admin) => {
    const parsed = staffRole.safeParse(role);
    if (!id.safeParse(userId).success || !parsed.success) return { ok: false, message: 'Choose a role.' };
    const result = await changeStaffRole(userId, parsed.data, admin);
    if (result.ok) refresh();
    return result;
  });
}

export async function staffActiveAction(userId: string, active: boolean): Promise<ActionResult> {
  return withAdmin('settings', async (admin) => {
    if (!id.safeParse(userId).success) return { ok: false, message: 'That staff member was not found.' };
    const result = await setStaffActive(userId, active === true, admin);
    if (result.ok) refresh();
    return result;
  });
}

export async function resetStaffPasswordAction(userId: string): Promise<ActionResult<{ password: string }>> {
  return withAdmin('settings', async (admin) => {
    if (!id.safeParse(userId).success) return { ok: false, message: 'That staff member was not found.' };
    return resetStaffPassword(userId, admin);
  });
}

/** Any staff member, for their own account. Signs out their other devices. */
export async function changeOwnPasswordAction(input: PasswordInput): Promise<ActionResult> {
  return withAdmin('dashboard', async (admin) => {
    const parsed = passwordSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    if (!(await allowRequest('admin-password', admin.userId))) return TOO_MANY;
    const user = await db().user.findUniqueOrThrow({
      where: { id: admin.userId },
      select: { passwordHash: true },
    });
    if (!(await compare(parsed.data.current, user.passwordHash ?? '')))
      return { ok: false, message: 'Your current password is not right.', fields: { current: 'Not right.' } };
    await db().$transaction(async (tx) => {
      await tx.user.update({
        where: { id: admin.userId },
        data: { passwordHash: await hash(parsed.data.next, 12), sessionVersion: { increment: 1 } },
      });
      await tx.adminSession.deleteMany({ where: { userId: admin.userId, id: { not: admin.sessionId } } });
      await logActivity(
        {
          userId: admin.userId,
          action: 'update',
          entity: 'account',
          entityId: admin.userId,
          details: { password: 'changed' },
        },
        tx,
      );
    });
    return { ok: true };
  });
}

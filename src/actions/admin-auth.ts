'use server';

import { compare } from 'bcryptjs';
import { createHash } from 'node:crypto';
import { redirect } from 'next/navigation';
import { type ActionResult, fieldProblem, invalid, TOO_MANY } from '@/lib/action-result';
import { isStaffRole } from '@/lib/admin-roles';
import { normalizeMobile } from '@/lib/phone';
import { checkTotp, newRecoveryCodes, newTotpKey, normalizeRecoveryCode, otpauthUri } from '@/lib/totp';
import { adminCodeSchema, adminSignInSchema, totpConfirmSchema, totpDisableSchema } from '@/schemas/admin';
import { logActivity } from '@/server/admin/activity';
import {
  codeStepUser,
  endAdminSession,
  getAdmin,
  startAdminSession,
  startCodeStep,
  withAdmin,
} from '@/server/admin/session';
import { findLogin } from '@/server/auth';
import { db } from '@/server/db';
import { allowRequest, clearRequests } from '@/server/rate-limit';
import { open, seal } from '@/server/secret-box';
import { site } from '@/config/site';

const WRONG = { ok: false, message: 'That email, mobile number or password is not right.' } as const;
/** Compared against when no account matches, so a wrong name takes as long as a wrong password. */
const NO_ONE = '$2b$12$ZSx1iG.Hokdtyh5hLZh2E./88MV8/DFTxPtBTq2bdQafxxbv6dDtW';
const TOTP = 'totp';
const hashCode = (code: string) => createHash('sha256').update(normalizeRecoveryCode(code)).digest('hex');

/** Step one: the password. Staff with two-step sign-in go on to the code. */
export async function adminSignInAction(input: unknown): Promise<ActionResult<{ needsCode: boolean }>> {
  const parsed = adminSignInSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const { login, password } = parsed.data;
  const account = normalizeMobile(login) ?? login.toLowerCase();
  if (!(await allowRequest('admin-login')) || !(await allowRequest('admin-login', account))) return TOO_MANY;

  const user = await findLogin(login);
  const matches = await compare(password, user?.passwordHash ?? NO_ONE);
  // Customers get the same answer as a wrong password, so this page does not tell who is staff.
  if (!user || !matches || !user.isActive || !isStaffRole(user.role)) return WRONG;
  // The password was right: the per-account count is there to stop guessing, so it starts again.
  await clearRequests('admin-login', account);

  if (user.totpEnabledAt && user.totpSecret) {
    await startCodeStep(user.id);
    return { ok: true, needsCode: true };
  }
  await startAdminSession(user.id);
  await logActivity({ userId: user.id, action: 'sign-in', entity: 'admin' });
  return { ok: true, needsCode: false };
}

/** Step two: a code from the authenticator app, or one of the recovery codes. */
export async function adminCodeAction(input: unknown): Promise<ActionResult> {
  const parsed = adminCodeSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const userId = await codeStepUser();
  if (!userId) return { ok: false, message: 'That took too long. Enter your password again.' };
  if (!(await allowRequest('admin-code')) || !(await allowRequest('admin-code', userId))) return TOO_MANY;

  const user = await db().user.findUnique({ where: { id: userId } });
  const key = user?.totpSecret ? open(user.totpSecret, TOTP) : null;
  if (!user || !key || !user.isActive || !isStaffRole(user.role))
    return { ok: false, message: 'Enter your password again.' };

  const code = parsed.data.code;
  let usedRecovery = false;
  if (!checkTotp(key, code)) {
    const hashed = hashCode(code);
    if (!user.totpRecovery.includes(hashed))
      return { ok: false, message: 'That code is not right. Check the time on your phone and try again.' };
    // A recovery code works once.
    await db().user.update({
      where: { id: user.id },
      data: { totpRecovery: user.totpRecovery.filter((item) => item !== hashed) },
    });
    usedRecovery = true;
  }
  await startAdminSession(user.id);
  await logActivity({
    userId: user.id,
    action: 'sign-in',
    entity: 'admin',
    details: usedRecovery ? { recoveryCode: true } : undefined,
  });
  return { ok: true };
}

export async function adminSignOutAction() {
  await endAdminSession();
  redirect('/admin/login');
}

/** Keeps the session open from the "still there?" prompt. Reading the session saves the time. */
export async function keepAdminSessionAction(): Promise<ActionResult> {
  return (await getAdmin()) ? { ok: true } : { ok: false, message: 'You have been signed out.' };
}

/** Starts turning on two-step sign-in: a new key, shown as a QR code until the first code checks out. */
export async function startTotpAction(): Promise<ActionResult<{ key: string; uri: string }>> {
  return withAdmin('settings', async (admin) => {
    // Turned on already: it has to be turned off first, with a code and the password.
    if (admin.totpEnabled) return { ok: false, message: 'Two-step sign-in is already on.' };
    const key = newTotpKey();
    await db().user.update({
      where: { id: admin.userId },
      data: { totpSecret: seal(key, TOTP), totpEnabledAt: null, totpRecovery: [] },
    });
    return { ok: true, key, uri: otpauthUri(key, admin.email ?? admin.name, site.shortName) };
  });
}

export async function confirmTotpAction(input: unknown): Promise<ActionResult<{ recoveryCodes: string[] }>> {
  return withAdmin('settings', async (admin) => {
    const parsed = totpConfirmSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    const user = await db().user.findUniqueOrThrow({ where: { id: admin.userId } });
    const key = user.totpSecret ? open(user.totpSecret, TOTP) : null;
    if (!key) return { ok: false, message: 'Start again: the setup has run out.' };
    if (!checkTotp(key, parsed.data.code))
      return fieldProblem('code', 'That code is not right. Check the time on your phone and try again.');
    const recoveryCodes = newRecoveryCodes();
    await db().user.update({
      where: { id: admin.userId },
      data: { totpEnabledAt: new Date(), totpRecovery: recoveryCodes.map(hashCode) },
    });
    await logActivity({
      userId: admin.userId,
      action: 'enable-2fa',
      entity: 'account',
      entityId: admin.userId,
    });
    return { ok: true, recoveryCodes };
  });
}

export async function disableTotpAction(input: unknown): Promise<ActionResult> {
  return withAdmin('settings', async (admin) => {
    const parsed = totpDisableSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    if (!(await allowRequest('admin-code', admin.userId))) return TOO_MANY;
    const user = await db().user.findUniqueOrThrow({ where: { id: admin.userId } });
    const key = user.totpSecret ? open(user.totpSecret, TOTP) : null;
    const passwordOk = await compare(parsed.data.password, user.passwordHash ?? NO_ONE);
    if (!passwordOk) return fieldProblem('password', 'That password is not right.');
    if (!key || !checkTotp(key, parsed.data.code)) return fieldProblem('code', 'That code is not right.');
    await db().user.update({
      where: { id: admin.userId },
      data: { totpSecret: null, totpEnabledAt: null, totpRecovery: [] },
    });
    await logActivity({
      userId: admin.userId,
      action: 'disable-2fa',
      entity: 'account',
      entityId: admin.userId,
    });
    return { ok: true };
  });
}

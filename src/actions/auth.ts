'use server';

import { createHash, randomBytes } from 'node:crypto';
import { hash } from 'bcryptjs';
import { cookies } from 'next/headers';
import { after } from 'next/server';
import { site } from '@/config/site';
import { PasswordResetEmail } from '@/emails/PasswordResetEmail';
import { type ActionResult, invalid, SERVER_PROBLEM, TOO_MANY } from '@/lib/action-result';
import { forgotPasswordSchema, resetPasswordSchema, signInSchema, signUpSchema } from '@/schemas/account';
import { findLogin, HINT, signOut, startSession } from '@/server/auth';
import { db } from '@/server/db';
import { sendEmail } from '@/server/email';
import { allowRequest } from '@/server/rate-limit';

export async function signInAction(input: unknown): Promise<ActionResult> {
  const parsed = signInSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  return startSession(parsed.data.login, parsed.data.password);
}

export async function signUpAction(input: unknown): Promise<ActionResult> {
  const parsed = signUpSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const { name, phone, password } = parsed.data;
  const email = parsed.data.email || null;

  try {
    if (!(await allowRequest('register'))) return TOO_MANY;
    const taken = await db().user.findFirst({
      where: { OR: [{ phone }, ...(email ? [{ email }] : [])] },
      select: { phone: true },
    });
    if (taken) {
      const field = taken.phone === phone ? 'phone' : 'email';
      const message = `This ${field === 'phone' ? 'mobile number' : 'email'} already has an account. Sign in instead.`;
      return { ok: false, message, fields: { [field]: message } };
    }
    // A new customer record, never an existing guest one: nobody has proved that this number is theirs.
    await db().user.create({
      data: {
        name,
        phone,
        email,
        passwordHash: await hash(password, 12),
        customer: { create: { name, phone, email } },
      },
    });
  } catch (error) {
    console.error('Sign-up failed', error);
    return SERVER_PROBLEM;
  }
  return startSession(phone, password);
}

export async function signOutAction() {
  (await cookies()).delete(HINT);
  await signOut({ redirectTo: '/' });
}

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

/** Answers the same whether or not the account exists, so nobody can use it to look people up. */
export async function requestPasswordReset(input: unknown): Promise<ActionResult> {
  const parsed = forgotPasswordSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  try {
    if (!(await allowRequest('password-reset'))) return TOO_MANY;
    const { login } = parsed.data;
    // Runs after the answer, so the time it takes gives nothing away either.
    after(async () => {
      try {
        const user = await findLogin(login);
        if (!user?.email || !user.isActive || !(await allowRequest('password-reset', user.id))) return;
        const token = randomBytes(32).toString('base64url');
        const identifier = `reset:${user.id}`;
        await db().$transaction([
          db().verificationToken.deleteMany({ where: { identifier } }),
          db().verificationToken.create({
            data: { identifier, token: hashToken(token), expires: new Date(Date.now() + 60 * 60 * 1000) },
          }),
        ]);
        await sendEmail({
          to: user.email,
          subject: 'Reset your Shamim Autos password',
          body: PasswordResetEmail({
            name: user.name ?? 'there',
            link: `${site.url}/reset-password?token=${token}`,
          }),
        });
      } catch (error) {
        console.error('Password reset email failed', error);
      }
    });
    return { ok: true };
  } catch (error) {
    console.error('Password reset failed', error);
    return SERVER_PROBLEM;
  }
}

export async function resetPassword(token: unknown, input: unknown): Promise<ActionResult> {
  const parsed = resetPasswordSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const expired = {
    ok: false,
    message: 'This link has expired or was already used. Please ask for a new one.',
  } as const;
  if (typeof token !== 'string' || token.length > 100) return expired;

  try {
    if (!(await allowRequest('password-reset'))) return TOO_MANY;
    const passwordHash = await hash(parsed.data.password, 12);
    return await db().$transaction(async (tx) => {
      const row = await tx.verificationToken.findUnique({ where: { token: hashToken(token) } });
      const userId = row?.identifier.startsWith('reset:') ? row.identifier.slice('reset:'.length) : null;
      if (!row || !userId || row.expires < new Date()) return expired;
      // Deleting it first means a link works once, even if it is opened twice at the same moment.
      const { count } = await tx.verificationToken.deleteMany({ where: { token: row.token } });
      if (!count) return expired;
      await tx.user.update({
        where: { id: userId },
        data: { passwordHash, sessionVersion: { increment: 1 } },
      });
      return { ok: true } as const;
    });
  } catch (error) {
    console.error('Setting a new password failed', error);
    return SERVER_PROBLEM;
  }
}

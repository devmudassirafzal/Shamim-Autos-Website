import 'server-only';
import { compare } from 'bcryptjs';
import NextAuth, { AuthError, CredentialsSignin } from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import { cookies } from 'next/headers';
import { type ActionResult, SERVER_PROBLEM, TOO_MANY } from '@/lib/action-result';
import { normalizeMobile } from '@/lib/phone';
import { signInSchema } from '@/schemas/account';
import { db } from './db';
import { allowRequest } from './rate-limit';

class TooManyTries extends CredentialsSignin {
  code = 'too-many';
}

/** Compared against when no account matches, so a wrong name takes as long as a wrong password. */
const NO_ONE = '$2b$12$ZSx1iG.Hokdtyh5hLZh2E./88MV8/DFTxPtBTq2bdQafxxbv6dDtW';

/** Finds an account by email or by any way of writing its mobile number. */
export function findLogin(login: string) {
  const email = login.trim().toLowerCase();
  const phone = normalizeMobile(login);
  return db().user.findUnique({ where: email.includes('@') ? { email } : { phone: phone ?? 'none' } });
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  // The host is only used for cookies. Links in emails always use NEXT_PUBLIC_SITE_URL.
  trustHost: true,
  // A mistyped password is not a server error, so it stays out of the logs.
  logger: { error: (error) => void (error instanceof CredentialsSignin || console.error(error)) },
  session: { strategy: 'jwt', maxAge: 60 * 60 * 24 * 30 },
  pages: { signIn: '/sign-in' },
  providers: [
    Credentials({
      credentials: { login: {}, password: {} },
      // The limits are here, not in the form's action, so calling the Auth.js address directly is limited too.
      authorize: async (input) => {
        const parsed = signInSchema.safeParse(input);
        if (!parsed.success) return null;
        const { login, password } = parsed.data;
        const account = normalizeMobile(login) ?? login.toLowerCase();
        if (!(await allowRequest('login')) || !(await allowRequest('login', account)))
          throw new TooManyTries();

        const user = await findLogin(login);
        const matches = await compare(password, user?.passwordHash ?? NO_ONE);
        if (!user?.isActive || !matches) return null;
        return { id: user.id, sessionVersion: user.sessionVersion };
      },
    }),
  ],
  callbacks: {
    jwt: ({ token, user }) => {
      if (user) {
        token.sub = user.id;
        token.version = (user as { sessionVersion?: number }).sessionVersion ?? 0;
      }
      return token;
    },
    // Only what the server needs to look the person up. Nothing personal is kept in the cookie.
    session: ({ session, token }) =>
      Object.assign(session, { user: { id: token.sub }, version: token.version }),
  },
});

/** Readable by scripts, so static pages know to sync the cart. It grants nothing. */
export const HINT = 'sa-account';

/** Signs in and sets the hint cookie. Only call it from a server action. */
export async function startSession(login: string, password: string): Promise<ActionResult> {
  try {
    await signIn('credentials', { login, password, redirect: false });
    (await cookies()).set(HINT, '1', { path: '/', sameSite: 'lax', maxAge: 60 * 60 * 24 * 30 });
    return { ok: true };
  } catch (error) {
    if (error instanceof AuthError) {
      if ((error as { code?: string }).code === 'too-many') return TOO_MANY;
      if (error.type === 'CredentialsSignin')
        return { ok: false, message: 'That mobile number, email or password is not right.' };
    }
    console.error('Sign-in failed', error);
    return SERVER_PROBLEM;
  }
}

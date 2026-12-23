'use server';

import { newsletterSchema } from '@/schemas/newsletter';
import { db } from '@/server/db';
import { allowRequest } from '@/server/rate-limit';

type Result = { ok: true } | { ok: false; message: string };

export async function subscribeToNewsletter(form: FormData): Promise<Result> {
  if (form.get('website')) return { ok: true };

  const parsed = newsletterSchema.safeParse({ email: form.get('email') });
  if (!parsed.success)
    return { ok: false, message: parsed.error.issues[0]?.message ?? 'Check your email address.' };

  try {
    if (!(await allowRequest('newsletter'))) {
      return { ok: false, message: 'Too many tries. Please wait an hour and try again.' };
    }
    const { email } = parsed.data;
    await db().newsletterSubscriber.upsert({
      where: { email },
      create: { email },
      update: { unsubscribedAt: null },
    });
    return { ok: true };
  } catch (error) {
    console.error('Newsletter sign-up failed', error);
    return { ok: false, message: "We couldn't sign you up just now. Please try again later." };
  }
}

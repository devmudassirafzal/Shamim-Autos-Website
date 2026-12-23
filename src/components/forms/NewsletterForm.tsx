'use client';

import { CircleCheck } from 'lucide-react';
import { type SubmitEvent, useState, useTransition } from 'react';
import { subscribeToNewsletter } from '@/actions/newsletter';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';

export function NewsletterForm() {
  const [error, setError] = useState<string>();
  const [done, setDone] = useState(false);
  const [pending, startTransition] = useTransition();

  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    startTransition(async () => {
      try {
        // Loaded on demand: this form is on every page and most visitors never use it.
        const { newsletterSchema } = await import('@/schemas/newsletter');
        const parsed = newsletterSchema.safeParse(Object.fromEntries(form));
        if (!parsed.success) return setError(parsed.error.issues[0]?.message);
        const result = await subscribeToNewsletter(form);
        if (result.ok) setDone(true);
        else setError(result.message);
      } catch {
        setError('You seem to be offline. Check your connection and try again.');
      }
    });
  };

  if (done) {
    return (
      <p role="status" className="flex items-start gap-3 type-body">
        <CircleCheck className="mt-0.5 size-5 shrink-0 text-neon" aria-hidden />
        You&apos;re on the list. We&apos;ll email you about new arrivals and offers.
      </p>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="grid content-start gap-3">
      <h2 className="type-mono-label text-fg">New arrivals and offers</h2>
      <Field label="Email address" htmlFor="newsletter-email" error={error}>
        <Input
          id="newsletter-email"
          name="email"
          type="email"
          autoComplete="email"
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={error ? 'newsletter-email-note' : undefined}
          onChange={() => setError(undefined)}
        />
      </Field>
      {/* Hidden from people. Bots fill it in and are ignored. */}
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
      <Button type="submit" variant="secondary" loading={pending} className="justify-self-start">
        Sign up
      </Button>
    </form>
  );
}

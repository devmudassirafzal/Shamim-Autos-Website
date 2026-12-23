'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { adminCodeAction, adminSignInAction } from '@/actions/admin-auth';
import { Button } from '@/components/ui/button';
import { FormMessage } from '@/components/ui/form-message';
import { TextField } from '@/components/ui/text-field';
import { useActionForm } from '@/hooks/use-action-form';
import { adminCodeSchema, adminSignInSchema } from '@/schemas/admin';

function PasswordStep({ onCode, next }: { onCode: () => void; next: string }) {
  const router = useRouter();
  const { form, submit, message, pending, done } = useActionForm({
    schema: adminSignInSchema,
    defaultValues: { login: '', password: '' },
    action: adminSignInAction,
    onDone: (_, result) => (result.needsCode ? onCode() : router.replace(next)),
  });
  return (
    <form onSubmit={submit} noValidate className="grid gap-5">
      <TextField
        form={form}
        name="login"
        label="Email or mobile number"
        autoComplete="username"
        autoCapitalize="none"
      />
      <TextField
        form={form}
        name="password"
        label="Password"
        type="password"
        autoComplete="current-password"
      />
      {message && <FormMessage>{message}</FormMessage>}
      <Button type="submit" size="lg" loading={pending || done}>
        Sign in
      </Button>
    </form>
  );
}

function CodeStep({ next, onRestart }: { next: string; onRestart: () => void }) {
  const router = useRouter();
  const box = useRef<HTMLDivElement>(null);
  const { form, submit, message, pending, done } = useActionForm({
    schema: adminCodeSchema,
    defaultValues: { code: '' },
    action: adminCodeAction,
    onDone: () => router.replace(next),
  });
  useEffect(() => box.current?.querySelector('input')?.focus(), []);
  return (
    <form onSubmit={submit} noValidate className="grid gap-5">
      <p className="type-body">Open your authenticator app and enter the 6-digit code for Shamim Autos.</p>
      <div ref={box}>
        <TextField
          form={form}
          name="code"
          label="Code"
          hint="Lost your phone? Enter one of your recovery codes."
          inputMode="numeric"
          autoComplete="one-time-code"
          autoCapitalize="characters"
        />
      </div>
      {message && <FormMessage>{message}</FormMessage>}
      <Button type="submit" size="lg" loading={pending || done}>
        Check code
      </Button>
      <Button variant="ghost" size="sm" onClick={onRestart}>
        Use another account
      </Button>
    </form>
  );
}

export function AdminLoginForm({ next, expired }: { next: string; expired: boolean }) {
  const [step, setStep] = useState<'password' | 'code'>('password');
  return (
    <div className="grid gap-5">
      {expired && step === 'password' && (
        <p role="status" className="rounded-control border border-warn-ink/50 p-3 text-warn-ink type-small">
          You were signed out after a while without activity. Sign in again to continue.
        </p>
      )}
      {step === 'password' ? (
        <PasswordStep next={next} onCode={() => setStep('code')} />
      ) : (
        <CodeStep next={next} onRestart={() => setStep('password')} />
      )}
    </div>
  );
}

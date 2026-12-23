'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { requestPasswordReset, resetPassword, signInAction, signUpAction } from '@/actions/auth';
import { Button } from '@/components/ui/button';
import { FormMessage } from '@/components/ui/form-message';
import { TextField } from '@/components/ui/text-field';
import { useActionForm } from '@/hooks/use-action-form';
import { forgotPasswordSchema, resetPasswordSchema, signInSchema, signUpSchema } from '@/schemas/account';
import { AUTH_LINK } from './AuthCard';

export function SignInForm({ next }: { next: string }) {
  const router = useRouter();
  const { form, submit, message, pending, done } = useActionForm({
    schema: signInSchema,
    defaultValues: { login: '', password: '' },
    action: signInAction,
    onDone: () => router.replace(next),
  });
  return (
    <form onSubmit={submit} noValidate className="grid gap-5">
      <TextField
        form={form}
        name="login"
        label="Mobile number or email"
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
      <Link href="/forgot-password" className={`${AUTH_LINK} justify-self-center type-small`}>
        Forgot your password?
      </Link>
    </form>
  );
}

export function SignUpForm({ next }: { next: string }) {
  const router = useRouter();
  const { form, submit, message, pending, done } = useActionForm({
    schema: signUpSchema,
    defaultValues: { name: '', phone: '', email: '', password: '' },
    action: signUpAction,
    onDone: () => router.replace(next),
  });
  return (
    <form onSubmit={submit} noValidate className="grid gap-5">
      <TextField form={form} name="name" label="Full name" autoComplete="name" />
      <TextField
        form={form}
        name="phone"
        label="Mobile number"
        type="tel"
        inputMode="tel"
        autoComplete="tel-national"
        placeholder="03XX XXXXXXX"
      />
      <TextField
        form={form}
        name="email"
        label="Email (optional)"
        hint="Needed to reset a forgotten password"
        type="email"
        autoComplete="email"
      />
      <TextField
        form={form}
        name="password"
        label="Password"
        hint="At least 8 characters"
        type="password"
        autoComplete="new-password"
      />
      {message && <FormMessage>{message}</FormMessage>}
      <Button type="submit" size="lg" loading={pending || done}>
        Create account
      </Button>
    </form>
  );
}

export function ForgotPasswordForm() {
  const { form, submit, message, pending, done } = useActionForm({
    schema: forgotPasswordSchema,
    defaultValues: { login: '' },
    action: requestPasswordReset,
  });
  if (done)
    return (
      <FormMessage tone="success">
        If that account has an email, a link to set a new password is on its way. It works for one hour.
        Please check your spam folder too.
      </FormMessage>
    );
  return (
    <form onSubmit={submit} noValidate className="grid gap-5">
      <TextField
        form={form}
        name="login"
        label="Email or mobile number"
        autoComplete="username"
        autoCapitalize="none"
      />
      {message && <FormMessage>{message}</FormMessage>}
      <Button type="submit" size="lg" loading={pending}>
        Send me a link
      </Button>
    </form>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const { form, submit, message, pending, done } = useActionForm({
    schema: resetPasswordSchema,
    defaultValues: { password: '', again: '' },
    action: (values) => resetPassword(token, values),
  });
  if (done)
    return (
      <div className="grid gap-5">
        <FormMessage tone="success">
          Your new password is saved. You were signed out on all devices.
        </FormMessage>
        <Button asChild size="lg">
          <Link href="/sign-in">Sign in</Link>
        </Button>
      </div>
    );
  return (
    <form onSubmit={submit} noValidate className="grid gap-5">
      <TextField
        form={form}
        name="password"
        label="New password"
        hint="At least 8 characters"
        type="password"
        autoComplete="new-password"
      />
      <TextField
        form={form}
        name="again"
        label="New password again"
        type="password"
        autoComplete="new-password"
      />
      {message && <FormMessage>{message}</FormMessage>}
      <Button type="submit" size="lg" loading={pending}>
        Save new password
      </Button>
    </form>
  );
}

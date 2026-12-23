'use client';

import { useWatch } from 'react-hook-form';
import { changePassword, saveProfile } from '@/actions/account';
import { Button } from '@/components/ui/button';
import { FormMessage } from '@/components/ui/form-message';
import { TextField } from '@/components/ui/text-field';
import { useActionForm } from '@/hooks/use-action-form';
import { changePasswordSchema, profileSchema } from '@/schemas/account';

const CARD = 'grid gap-5 rounded-card border border-line bg-surface p-5 sm:p-6';

export function ProfileForm({ profile }: { profile: { name: string; phone: string; email: string } }) {
  const { form, submit, message, done, pending } = useActionForm({
    schema: profileSchema,
    defaultValues: { ...profile, password: '' },
    action: saveProfile,
    onDone: (saved) => saved.resetField('password'),
  });
  const [phone, email] = useWatch({ control: form.control, name: ['phone', 'email'] });
  const loginChanged = phone !== profile.phone || email !== profile.email;
  return (
    <form onSubmit={submit} noValidate className={CARD}>
      <h2 className="type-h3">Your details</h2>
      <TextField form={form} name="name" label="Full name" autoComplete="name" />
      <TextField
        form={form}
        name="phone"
        label="Mobile number"
        type="tel"
        inputMode="tel"
        autoComplete="tel-national"
      />
      <TextField
        form={form}
        name="email"
        label="Email (optional)"
        hint="For order updates and to reset your password"
        type="email"
        autoComplete="email"
      />
      {loginChanged && (
        <TextField
          form={form}
          name="password"
          label="Your password"
          hint="Needed to change your mobile number or email"
          type="password"
          autoComplete="current-password"
        />
      )}
      {message && <FormMessage>{message}</FormMessage>}
      {done && <FormMessage tone="success">Your details are saved.</FormMessage>}
      <Button type="submit" loading={pending} className="justify-self-start">
        Save details
      </Button>
    </form>
  );
}

export function PasswordForm() {
  const { form, submit, message, done, pending } = useActionForm({
    schema: changePasswordSchema,
    defaultValues: { current: '', password: '', again: '' },
    action: changePassword,
    onDone: (saved) => saved.reset(),
  });
  return (
    <form onSubmit={submit} noValidate className={CARD}>
      <h2 className="type-h3">Change password</h2>
      <TextField
        form={form}
        name="current"
        label="Current password"
        type="password"
        autoComplete="current-password"
      />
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
      {done && (
        <FormMessage tone="success">Password changed. Your other devices were signed out.</FormMessage>
      )}
      <Button type="submit" loading={pending} className="justify-self-start">
        Change password
      </Button>
    </form>
  );
}

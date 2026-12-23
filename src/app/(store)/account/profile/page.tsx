import type { Metadata } from 'next';
import { PasswordForm, ProfileForm } from '@/components/account/ProfileForms';
import { requireAccount } from '@/server/session';

export const metadata: Metadata = { title: 'Your profile' };

export default async function ProfilePage() {
  const { name, phone, email } = await requireAccount('/account/profile');
  return (
    <div className="grid max-w-2xl gap-6">
      <h1 className="type-h1">Your profile</h1>
      <ProfileForm profile={{ name, phone: phone ?? '', email: email ?? '' }} />
      <PasswordForm />
    </div>
  );
}

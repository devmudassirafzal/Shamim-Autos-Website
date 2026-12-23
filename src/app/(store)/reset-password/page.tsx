import type { Metadata } from 'next';
import Link from 'next/link';
import { AUTH_LINK, AuthCard } from '@/components/account/AuthCard';
import { ResetPasswordForm } from '@/components/account/AuthForms';

export const metadata: Metadata = {
  title: 'Set a new password',
  robots: { index: false },
  referrer: 'no-referrer',
};

type Props = { searchParams: Promise<{ token?: string }> };

export default async function ResetPasswordPage({ searchParams }: Props) {
  const { token } = await searchParams;
  return (
    <AuthCard
      title="Set a new password"
      text="Choose a password you do not use anywhere else."
      footer={
        <>
          Link not working?{' '}
          <Link href="/forgot-password" className={AUTH_LINK}>
            Ask for a new one
          </Link>
        </>
      }
    >
      <ResetPasswordForm token={typeof token === 'string' ? token : ''} />
    </AuthCard>
  );
}

import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AUTH_LINK, AuthCard } from '@/components/account/AuthCard';
import { SignUpForm } from '@/components/account/AuthForms';
import { safeNext } from '@/lib/safe-next';
import { getAccount } from '@/server/session';

export const metadata: Metadata = { title: 'Create an account', robots: { index: false } };

type Props = { searchParams: Promise<{ next?: string }> };

export default async function SignUpPage({ searchParams }: Props) {
  const next = safeNext((await searchParams).next);
  if (await getAccount()) redirect(next);
  return (
    <AuthCard
      title="Create an account"
      text="Order faster and keep your cars, addresses and orders in one place."
      footer={
        <>
          Have an account?{' '}
          <Link href={`/sign-in?next=${encodeURIComponent(next)}`} className={AUTH_LINK}>
            Sign in
          </Link>
        </>
      }
    >
      <SignUpForm next={next} />
    </AuthCard>
  );
}

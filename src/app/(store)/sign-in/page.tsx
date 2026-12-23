import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AUTH_LINK, AuthCard } from '@/components/account/AuthCard';
import { SignInForm } from '@/components/account/AuthForms';
import { safeNext } from '@/lib/safe-next';
import { getAccount } from '@/server/session';

export const metadata: Metadata = { title: 'Sign in', robots: { index: false } };

type Props = { searchParams: Promise<{ next?: string }> };

export default async function SignInPage({ searchParams }: Props) {
  const next = safeNext((await searchParams).next);
  if (await getAccount()) redirect(next);
  return (
    <AuthCard
      title="Sign in"
      text="See your orders, saved addresses and cars."
      footer={
        <>
          New here?{' '}
          <Link href={`/sign-up?next=${encodeURIComponent(next)}`} className={AUTH_LINK}>
            Create an account
          </Link>
          . You can also order without one.
        </>
      }
    >
      <SignInForm next={next} />
    </AuthCard>
  );
}

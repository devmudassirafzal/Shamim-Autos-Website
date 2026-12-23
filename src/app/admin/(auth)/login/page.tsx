import type { Metadata } from 'next';
import Image from 'next/image';
import { redirect } from 'next/navigation';
import { AdminLoginForm } from '@/components/admin/AdminLoginForm';
import { safeNext } from '@/lib/safe-next';
import { getAdmin } from '@/server/admin/session';

export const metadata: Metadata = { title: 'Sign in' };

/** Only admin pages: a link to this page can never send staff elsewhere. */
const adminNext = (next: unknown) => {
  const path = safeNext(next, '/admin');
  return path === '/admin' || path.startsWith('/admin/') ? path : '/admin';
};

export default async function AdminLoginPage({ searchParams }: PageProps<'/admin/login'>) {
  const { next, expired } = await searchParams;
  const target = adminNext(next);
  if (await getAdmin()) redirect(target);

  return (
    <main className="grid min-h-dvh place-items-center texture-grid p-4">
      <div className="grid w-full max-w-sm gap-8">
        <div className="grid justify-items-center gap-3">
          <Image
            src="/brand/logo-full.png"
            alt="Shamim Autos"
            width={1564}
            height={430}
            sizes="200px"
            priority
            className="h-auto w-[200px]"
          />
          <span className="rounded-pill border border-line-strong px-3 type-mono-label text-muted">
            Staff admin
          </span>
        </div>
        <div className="grid gap-6 rounded-card border border-line bg-surface p-6 shadow-card sm:p-8">
          <header className="grid gap-1">
            <h1 className="type-h2">Sign in</h1>
            <p className="text-muted type-body">For Shamim Autos staff only.</p>
          </header>
          <AdminLoginForm next={target} expired={expired === '1'} />
        </div>
      </div>
    </main>
  );
}

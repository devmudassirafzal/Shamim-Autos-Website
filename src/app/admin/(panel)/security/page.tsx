import type { Metadata } from 'next';
import { TotpSetup } from '@/components/admin/TotpSetup';
import { PageHeader, Panel } from '@/components/admin/ui';
import { formatDateTime } from '@/lib/admin-format';
import { requireAdmin } from '@/server/admin/session';
import { db } from '@/server/db';

export const metadata: Metadata = { title: 'Sign-in security' };

export default async function SecurityPage() {
  const admin = await requireAdmin('settings', '/admin/security');
  const [user, sessions] = await Promise.all([
    db().user.findUniqueOrThrow({
      where: { id: admin.userId },
      select: { totpEnabledAt: true, totpRecovery: true, lastLoginAt: true },
    }),
    db().adminSession.findMany({
      where: { userId: admin.userId, expiresAt: { gt: new Date() } },
      orderBy: { lastSeenAt: 'desc' },
      select: { id: true, createdAt: true, lastSeenAt: true, userAgent: true },
    }),
  ]);

  return (
    <>
      <PageHeader
        title="Sign-in security"
        text={`Staff are signed out after ${admin.idleMinutes} minutes without using the admin.`}
      />
      <div className="grid max-w-3xl gap-6">
        <Panel title="Two-step sign-in">
          <p className="text-muted type-body">
            With two-step sign-in, your password alone is not enough: you also enter a code from an
            authenticator app on your phone (Google Authenticator, Microsoft Authenticator or similar).
          </p>
          <TotpSetup
            enabled={Boolean(user.totpEnabledAt)}
            recoveryLeft={user.totpRecovery.length}
            since={user.totpEnabledAt ? formatDateTime(user.totpEnabledAt) : null}
          />
        </Panel>
        <Panel title="Where you are signed in">
          <ul className="grid gap-3">
            {sessions.map((session) => (
              <li key={session.id} className="grid gap-1 border-b border-line pb-3 last:border-0 last:pb-0">
                <span className="type-small">
                  {session.userAgent ?? 'Unknown browser'}
                  {session.id === admin.sessionId && (
                    <span className="ml-2 type-mono-label text-accent-ink">This device</span>
                  )}
                </span>
                <span className="type-mono-label text-muted">
                  Signed in {formatDateTime(session.createdAt)} · last used{' '}
                  {formatDateTime(session.lastSeenAt)}
                </span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </>
  );
}

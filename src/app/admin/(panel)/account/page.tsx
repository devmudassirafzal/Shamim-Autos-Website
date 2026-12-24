import type { Metadata } from 'next';
import { ChangePasswordForm } from '@/components/admin/staff/StaffManager';
import { PageHeader, Panel } from '@/components/admin/ui';
import { ROLE_LABEL } from '@/lib/admin-roles';
import { requireAdmin } from '@/server/admin/session';

export const metadata: Metadata = { title: 'My account' };

export default async function AccountPage() {
  const admin = await requireAdmin('dashboard', '/admin/account');
  return (
    <>
      <PageHeader
        title="My account"
        text={`${admin.name} · ${admin.email ?? ''} · ${ROLE_LABEL[admin.role]}`}
      />
      <Panel title="Change password" className="max-w-2xl">
        <ChangePasswordForm />
      </Panel>
    </>
  );
}

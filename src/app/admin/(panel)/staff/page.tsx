import type { Metadata } from 'next';
import { StaffManager } from '@/components/admin/staff/StaffManager';
import { PageHeader, Panel } from '@/components/admin/ui';
import { formatDateTime } from '@/lib/admin-format';
import type { StaffRole } from '@/lib/admin-roles';
import { requireAdmin } from '@/server/admin/session';
import { listStaff } from '@/server/admin/staff';

export const metadata: Metadata = { title: 'Staff' };

export default async function StaffPage() {
  const admin = await requireAdmin('settings', '/admin/staff');
  const staff = await listStaff();
  return (
    <>
      <PageHeader title="Staff" text="Who can sign in to the admin, and what each person can do." />
      <Panel className="max-w-4xl">
        <StaffManager
          me={admin.userId}
          staff={staff.map((person) => ({
            id: person.id,
            name: person.name ?? 'Staff',
            email: person.email,
            role: person.role as StaffRole,
            isActive: person.isActive,
            lastLogin: person.lastLoginAt ? formatDateTime(person.lastLoginAt) : null,
            twoStep: Boolean(person.totpEnabledAt),
          }))}
        />
      </Panel>
    </>
  );
}

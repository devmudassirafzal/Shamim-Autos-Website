import { Plus } from 'lucide-react';
import { cookies } from 'next/headers';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { AdminFrame } from '@/components/admin/AdminFrame';
import { AdminSearch, NotificationBell, ProfileMenu } from '@/components/admin/TopBarParts';
import { Button } from '@/components/ui/button';
import { ADMIN_NAV, NAV_COOKIE } from '@/config/admin-nav';
import { can, ROLE_LABEL } from '@/lib/admin-roles';
import { latestNotifications } from '@/server/admin/notifications';
import { getAdmin } from '@/server/admin/session';

export default async function AdminPanelLayout({ children }: { children: ReactNode }) {
  const admin = await getAdmin();
  // Signed out: each page sends people to the login page with its own address, so they come back to it.
  if (!admin) return children;
  const [jar, notices] = await Promise.all([cookies(), latestNotifications()]);
  const groups = ADMIN_NAV.map((group) => ({
    ...group,
    links: group.links.filter((link) => can(admin.role, link.area)),
  })).filter((group) => group.links.length);

  return (
    <AdminFrame
      groups={groups}
      collapsed={jar.get(NAV_COOKIE)?.value === 'collapsed'}
      idleMinutes={admin.idleMinutes}
      topBar={
        <>
          <AdminSearch />
          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            {can(admin.role, 'catalogue') && (
              <Button asChild size="sm">
                <Link href="/admin/products/new" aria-label="Add product">
                  <Plus aria-hidden />
                  <span className="hidden md:inline">Add product</span>
                </Link>
              </Button>
            )}
            <NotificationBell items={notices.items} unread={notices.unread} />
            <ProfileMenu
              name={admin.name}
              role={ROLE_LABEL[admin.role]}
              canSecure={can(admin.role, 'settings')}
            />
          </div>
        </>
      }
    >
      {children}
    </AdminFrame>
  );
}

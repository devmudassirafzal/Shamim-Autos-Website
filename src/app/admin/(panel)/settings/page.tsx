import type { Metadata } from 'next';
import { AlertsForm, StoreForm, TemplatesForm } from '@/components/admin/settings/SettingsForms';
import { FilterLinks, PageHeader, Panel } from '@/components/admin/ui';
import { requireAdmin } from '@/server/admin/session';
import { getSetting } from '@/server/settings';

export const metadata: Metadata = { title: 'Settings' };

const TABS = [
  { key: 'store', label: 'Store details' },
  { key: 'alerts', label: 'Alerts' },
  { key: 'messages', label: 'WhatsApp messages' },
] as const;

export default async function SettingsPage({ searchParams }: PageProps<'/admin/settings'>) {
  await requireAdmin('settings', '/admin/settings');
  const { tab: wanted } = await searchParams;
  const tab = TABS.find((item) => item.key === wanted)?.key ?? 'store';
  const [store, alerts, bookings, templates] = await Promise.all([
    getSetting('store'),
    getSetting('alerts'),
    getSetting('bookings'),
    getSetting('whatsapp-templates'),
  ]);

  return (
    <>
      <PageHeader
        title="Settings"
        text="Working hours and slots are under Bookings. Payments and delivery have their own pages."
      />
      <FilterLinks
        label="Section"
        items={TABS.map((item) => ({
          href: `/admin/settings?tab=${item.key}`,
          label: item.label,
          active: item.key === tab,
        }))}
      />
      <Panel className="max-w-3xl">
        {tab === 'store' && <StoreForm initial={store} />}
        {tab === 'alerts' && <AlertsForm initial={{ ...alerts, staffEmail: bookings.staffEmail ?? '' }} />}
        {tab === 'messages' && <TemplatesForm initial={templates} />}
      </Panel>
    </>
  );
}

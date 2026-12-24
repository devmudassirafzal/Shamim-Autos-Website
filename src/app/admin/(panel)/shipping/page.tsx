import type { Metadata } from 'next';
import { CommerceForm, StandardZones, ZoneList } from '@/components/admin/money/ShippingEditor';
import { PageHeader, Panel } from '@/components/admin/ui';
import { rupeesInput } from '@/lib/money';
import { listZones } from '@/server/admin/money';
import { requireAdmin } from '@/server/admin/session';
import { getSetting } from '@/server/settings';

export const metadata: Metadata = { title: 'Shipping' };

export default async function ShippingPage() {
  await requireAdmin('money', '/admin/shipping');
  const [zones, commerce] = await Promise.all([listZones(), getSetting('commerce')]);
  const names = new Set(zones.map((zone) => zone.name));

  return (
    <>
      <PageHeader
        title="Shipping"
        text="Where the courier goes, what it costs and how long it takes. Changes show at checkout straight away."
      />
      <div className="grid gap-4 lg:gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Panel title="Delivery zones">
          <StandardZones missing={!['Punjab', 'Sindh', 'KPK'].every((name) => names.has(name))} />
          <ZoneList zones={zones} />
        </Panel>
        <Panel title="Cash on Delivery and pickup" className="self-start">
          <CommerceForm
            initial={{
              codFee: rupeesInput(commerce.codFeePaisa) || '0',
              maxCod: rupeesInput(commerce.maxCodPaisa),
              pickupEnabled: commerce.pickupEnabled,
              defaultItemGrams: String(commerce.defaultItemGrams),
            }}
          />
        </Panel>
      </div>
    </>
  );
}

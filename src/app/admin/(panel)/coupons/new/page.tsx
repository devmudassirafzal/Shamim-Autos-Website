import type { Metadata } from 'next';
import { CouponForm } from '@/components/admin/money/CouponForm';
import { PageHeader, Panel } from '@/components/admin/ui';
import { couponTargets } from '@/server/admin/money';
import { requireAdmin } from '@/server/admin/session';

export const metadata: Metadata = { title: 'New coupon' };

export default async function NewCouponPage() {
  await requireAdmin('money', '/admin/coupons/new');
  const targets = await couponTargets();
  return (
    <>
      <PageHeader back={{ href: '/admin/coupons', label: 'Coupons' }} title="New coupon" />
      <Panel className="max-w-3xl">
        <CouponForm
          couponId={null}
          targets={targets}
          initial={{
            code: '',
            description: '',
            type: 'PERCENT',
            value: '',
            minOrder: '',
            maxDiscount: '',
            usageLimit: '',
            perCustomerLimit: '',
            startsAt: '',
            endsAt: '',
            isActive: true,
            categoryIds: [],
            productIds: [],
          }}
        />
      </Panel>
    </>
  );
}

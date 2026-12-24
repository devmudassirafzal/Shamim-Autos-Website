import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { CouponForm } from '@/components/admin/money/CouponForm';
import { PageHeader, Panel } from '@/components/admin/ui';
import { toPakistanInput } from '@/lib/admin-format';
import { rupeesInput } from '@/lib/money';
import { couponTargets, getCoupon } from '@/server/admin/money';
import { requireAdmin } from '@/server/admin/session';

export const metadata: Metadata = { title: 'Coupon' };

export default async function CouponPage({ params }: PageProps<'/admin/coupons/[id]'>) {
  const { id } = await params;
  await requireAdmin('money', `/admin/coupons/${id}`);
  const [coupon, targets] = await Promise.all([getCoupon(id), couponTargets()]);
  if (!coupon) notFound();
  return (
    <>
      <PageHeader
        back={{ href: '/admin/coupons', label: 'Coupons' }}
        title={coupon.code}
        text={`Used ${coupon.usedCount} time${coupon.usedCount === 1 ? '' : 's'}.`}
      />
      <Panel className="max-w-3xl">
        <CouponForm
          couponId={coupon.id}
          targets={targets}
          usedCount={coupon.usedCount}
          initial={{
            code: coupon.code,
            description: coupon.description ?? '',
            type: coupon.type,
            value:
              coupon.type === 'PERCENT'
                ? String(coupon.value)
                : coupon.type === 'FIXED'
                  ? rupeesInput(coupon.value)
                  : '',
            minOrder: rupeesInput(coupon.minOrderPaisa),
            maxDiscount: rupeesInput(coupon.maxDiscountPaisa),
            usageLimit: coupon.usageLimit === null ? '' : String(coupon.usageLimit),
            perCustomerLimit: coupon.perCustomerLimit === null ? '' : String(coupon.perCustomerLimit),
            startsAt: toPakistanInput(coupon.startsAt),
            endsAt: toPakistanInput(coupon.endsAt),
            isActive: coupon.isActive,
            categoryIds: coupon.categoryIds,
            productIds: coupon.productIds,
          }}
        />
      </Panel>
    </>
  );
}

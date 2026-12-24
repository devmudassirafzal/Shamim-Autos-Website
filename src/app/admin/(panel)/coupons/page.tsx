import { Plus } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Empty, PageHeader, Panel, TableWrap, Tag, tableClasses } from '@/components/admin/ui';
import { Button } from '@/components/ui/button';
import { formatDate } from '@/lib/admin-format';
import { COUPON_STATE_LABEL, couponState, couponSummary } from '@/lib/coupon-text';
import { listCoupons } from '@/server/admin/money';
import { requireAdmin } from '@/server/admin/session';

export const metadata: Metadata = { title: 'Coupons' };

const TONE = { on: 'good', off: 'muted', scheduled: 'info', ended: 'muted', 'used-up': 'warn' } as const;

export default async function CouponsPage() {
  await requireAdmin('money', '/admin/coupons');
  const coupons = await listCoupons();
  const now = new Date();

  return (
    <>
      <PageHeader
        title="Coupons"
        text="Discount codes customers type in the cart or at checkout."
        actions={
          <Button asChild size="sm">
            <Link href="/admin/coupons/new">
              <Plus aria-hidden /> New coupon
            </Link>
          </Button>
        }
      />
      <Panel>
        {coupons.length ? (
          <TableWrap label="Coupons">
            <table className={tableClasses.table}>
              <thead className={tableClasses.head}>
                <tr>
                  <th>Code</th>
                  <th>Discount</th>
                  <th>Used</th>
                  <th>Dates</th>
                  <th>State</th>
                </tr>
              </thead>
              <tbody>
                {coupons.map((coupon) => {
                  const state = couponState(coupon, now);
                  return (
                    <tr key={coupon.id} className={tableClasses.row}>
                      <td>
                        <Link
                          href={`/admin/coupons/${coupon.id}`}
                          className="font-mono font-medium hover:underline"
                        >
                          {coupon.code}
                        </Link>
                        {coupon.description && (
                          <span className="block max-w-56 truncate text-muted type-small">
                            {coupon.description}
                          </span>
                        )}
                      </td>
                      <td>{couponSummary(coupon)}</td>
                      <td className="tabular-nums">
                        {coupon.usedCount}
                        {coupon.usageLimit !== null && (
                          <span className="text-muted"> / {coupon.usageLimit}</span>
                        )}
                      </td>
                      <td className="text-muted type-small">
                        {coupon.startsAt ? formatDate(coupon.startsAt) : 'Now'} –{' '}
                        {coupon.endsAt ? formatDate(coupon.endsAt) : 'no end'}
                      </td>
                      <td>
                        <Tag tone={TONE[state]}>{COUPON_STATE_LABEL[state]}</Tag>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </TableWrap>
        ) : (
          <Empty
            title="No coupons yet"
            text="Make a code for Eid, a workshop discount or free delivery."
            action={
              <Button asChild size="sm">
                <Link href="/admin/coupons/new">New coupon</Link>
              </Button>
            }
          />
        )}
      </Panel>
    </>
  );
}

import { CircleAlert } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { DrawnCheck } from '@/components/order/DrawnCheck';
import { PaymentProof } from '@/components/order/PaymentProof';
import { Button, WhatsAppButton } from '@/components/ui/button';
import { site } from '@/config/site';
import { formatPaisa } from '@/lib/money';
import { daysText, isManualPayment } from '@/lib/order-status';
import { formatMobile } from '@/lib/phone';
import { getOrderByKey, type OrderView, paymentAccountsFor } from '@/server/order-view';
import { proofProblem } from '@/server/orders';

export const metadata: Metadata = {
  title: 'Order placed',
  robots: { index: false },
  referrer: 'no-referrer',
};

type Props = {
  params: Promise<{ number: string }>;
  searchParams: Promise<{ key?: string; upload?: string }>;
};

const nextSteps = (order: OrderView): [title: string, text: string][] => [
  isManualPayment(order.paymentMethod)
    ? ['We check your payment', 'After you send the screenshot, we match it with our account.']
    : ['We confirm your order', `We call or message you on ${formatMobile(order.contactPhone)}.`],
  ['We pack your items', 'Every part is checked against your order before it leaves.'],
  order.deliveryMethod === 'PICKUP'
    ? ['You collect it', 'We message you as soon as it is ready at our shop.']
    : [
        'The courier brings it to you',
        order.minDays !== null && order.maxDays !== null
          ? `In about ${daysText(order.minDays, order.maxDays)}. You get a tracking number.`
          : 'You get a tracking number.',
      ],
];

export default async function ThanksPage({ params, searchParams }: Props) {
  const [{ number }, { key, upload }] = await Promise.all([params, searchParams]);
  const order = await getOrderByKey(number, key);
  if (!order) notFound();
  const needsProof = proofProblem(order) === null;
  const accounts = needsProof ? await paymentAccountsFor(order.paymentMethod) : [];
  // No private link here: a shared message can be forwarded to anyone.
  const share = `I just ordered from ${site.name}. Order ${order.number}, ${formatPaisa(order.totalPaisa)}. ${site.url}`;

  return (
    <div className="container-page grid max-w-3xl gap-8 py-10 sm:py-16">
      <header className="grid justify-items-center gap-4 text-center">
        <DrawnCheck />
        <h1 className="type-h1">Thank you, {order.contactName.split(' ')[0]}</h1>
        <p className="text-muted type-body-lg">
          {needsProof
            ? 'Your order is saved. One step is left: send us your payment.'
            : 'We have your order.'}
        </p>
        <p className="grid gap-1 rounded-card border border-line-strong bg-surface px-8 py-4">
          <span className="type-mono-label text-muted">Order number</span>
          <span className="font-mono text-2xl font-bold text-accent-ink">{order.number}</span>
        </p>
      </header>

      {upload === 'failed' && needsProof && (
        <p
          role="alert"
          className="flex items-start gap-2 rounded-card border border-danger-ink/50 p-4 text-danger-ink type-body"
        >
          <CircleAlert className="mt-1 size-4 shrink-0" aria-hidden />
          Your order went through, but the screenshot did not upload. Please send it again below.
        </p>
      )}
      {needsProof && (
        <PaymentProof
          number={order.number}
          accessKey={key}
          method={order.paymentMethod}
          total={order.totalPaisa}
          accounts={accounts}
        />
      )}

      <section
        aria-labelledby="next"
        className="grid gap-6 rounded-card border border-line bg-surface p-5 sm:p-8"
      >
        <h2 id="next" className="type-h3">
          What happens next
        </h2>
        <ol className="grid">
          {nextSteps(order).map(([title, text], index, all) => (
            <li
              key={title}
              className="grid animate-rise-in grid-cols-[40px_minmax(0,1fr)] gap-4"
              style={{ animationDelay: `${900 + index * 120}ms` }}
            >
              <span className="flex flex-col items-center" aria-hidden>
                <span className="grid size-10 shrink-0 place-items-center rounded-pill border border-accent-ink font-mono font-bold text-accent-ink">
                  {index + 1}
                </span>
                {index < all.length - 1 && <span className="w-0.5 grow bg-line-strong" />}
              </span>
              <span className="grid content-start gap-1 pt-1.5 pb-6">
                <span className="font-display font-bold">{title}</span>
                <span className="text-muted type-body">{text}</span>
              </span>
            </li>
          ))}
        </ol>
      </section>

      <div className="flex flex-wrap justify-center gap-3">
        <Button asChild>
          <Link href={`/order/${order.number}?key=${key}`}>Track order</Link>
        </Button>
        <WhatsAppButton href={`https://wa.me/?text=${encodeURIComponent(share)}`}>
          Share on WhatsApp
        </WhatsAppButton>
        <Button asChild variant="secondary">
          <Link href="/shop" prefetch={false}>
            Continue shopping
          </Link>
        </Button>
      </div>
      <p className="text-center text-muted type-small">
        {order.contactEmail
          ? `We are sending the details to ${order.contactEmail}.`
          : 'Save your order number. You need it with your mobile number to track your order.'}
      </p>
    </div>
  );
}

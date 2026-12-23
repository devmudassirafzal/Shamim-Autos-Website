import { BadgeCheck, MessageSquareText } from 'lucide-react';
import Image from 'next/image';
import { WhatsAppButton } from '@/components/ui/button';
import { Rating } from '@/components/ui/rating';
import { whatsappLink } from '@/config/site';
import type { ReviewSummary } from '@/server/product';
import { HelpfulButton } from './HelpfulButton';

const dateFormat = new Intl.DateTimeFormat('en-PK', { day: 'numeric', month: 'short', year: 'numeric' });

export function Reviews({ summary, productName }: { summary: ReviewSummary; productName: string }) {
  if (summary.count === 0)
    return (
      <div className="grid justify-items-start gap-4 rounded-card border border-line bg-surface p-6">
        <MessageSquareText className="size-8 text-accent-ink" aria-hidden />
        <p className="type-body">
          No reviews yet. Bought this from us? Send us your photos and a few words on WhatsApp and we will add
          your review.
        </p>
        <WhatsAppButton href={whatsappLink(`Hi Shamim Autos, I want to review ${productName}.`)} size="sm">
          Send a review
        </WhatsAppButton>
      </div>
    );

  return (
    <div className="grid gap-8 lg:grid-cols-[18rem_minmax(0,1fr)]">
      <div className="grid content-start gap-4">
        <p className="flex items-baseline gap-2">
          <span className="type-h1 tabular-nums">{summary.average.toFixed(1)}</span>
          <span className="text-muted">out of 5</span>
        </p>
        <Rating value={summary.average} count={summary.count} />
        <dl className="grid gap-2">
          {[5, 4, 3, 2, 1].map((star) => {
            const count = summary.stars[star - 1] ?? 0;
            return (
              <div key={star} className="grid grid-cols-[3.5rem_1fr_2rem] items-center gap-3 type-small">
                <dt className="text-muted">{star} star</dt>
                <dd className="h-2 overflow-hidden rounded-pill bg-graphite">
                  <span
                    className="block h-full origin-left rounded-pill bg-neon"
                    style={{ transform: `scaleX(${summary.count ? count / summary.count : 0})` }}
                  />
                </dd>
                <dd className="text-right text-muted tabular-nums">{count}</dd>
              </div>
            );
          })}
        </dl>
      </div>
      <ul className="grid gap-4">
        {summary.reviews.map((review) => (
          <li key={review.id} className="grid gap-3 rounded-card border border-line bg-surface p-5">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <Rating value={review.rating} />
              {review.title && <h3 className="font-display font-bold">{review.title}</h3>}
            </div>
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-muted type-small">
              <span className="text-fg">{review.author}</span>
              {review.verified && (
                <span className="inline-flex items-center gap-1 text-accent-ink">
                  <BadgeCheck className="size-4" aria-hidden /> Verified buyer
                </span>
              )}
              <time dateTime={review.createdAt.toISOString()}>{dateFormat.format(review.createdAt)}</time>
            </p>
            {review.body && <p className="type-body">{review.body}</p>}
            {review.images.length > 0 && (
              <ul className="flex flex-wrap gap-2" aria-label="Customer photos">
                {review.images.map((image) => (
                  <li
                    key={image.url}
                    className="relative size-20 overflow-hidden rounded-control border border-line bg-carbon"
                  >
                    <a
                      href={image.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Open photo: ${image.alt}`}
                    >
                      <Image src={image.url} alt={image.alt} fill sizes="80px" className="object-cover" />
                    </a>
                  </li>
                ))}
              </ul>
            )}
            {review.reply && (
              <div className="grid gap-1 rounded-control border-l-2 border-neon bg-carbon/60 px-4 py-3">
                <p className="font-medium text-accent-ink type-small">Reply from Shamim Autos</p>
                <p className="whitespace-pre-line type-small">{review.reply}</p>
              </div>
            )}
            <div>
              <HelpfulButton reviewId={review.id} initial={review.helpful} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

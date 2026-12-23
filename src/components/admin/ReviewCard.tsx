'use client';

import { Check, EyeOff, MessageSquareReply, Star, X } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { replyReviewAction, reviewStatusAction } from '@/actions/admin-reviews';
import { Tag } from '@/components/admin/ui';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/field';
import { formatDateTime } from '@/lib/admin-format';
import { toast } from '@/lib/toast';
import type { ReviewRow } from '@/server/admin/reviews';

const DONE = {
  APPROVED: 'Shown on the shop.',
  HIDDEN: 'Hidden from the shop.',
  REJECTED: 'Rejected.',
  PENDING: 'Moved back to waiting.',
} as const;

export function ReviewCard({ review }: { review: ReviewRow }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [replying, setReplying] = useState(false);
  const [reply, setReply] = useState(review.reply ?? '');
  const [error, setError] = useState<string>();

  const setStatus = (status: keyof typeof DONE) =>
    start(async () => {
      const result = await reviewStatusAction([review.id], status);
      if (!result.ok) return void toast.error(result.message);
      toast.success(DONE[status]);
      router.refresh();
    });

  const saveReply = () =>
    start(async () => {
      setError(undefined);
      const result = await replyReviewAction({ id: review.id, reply });
      if (!result.ok) return setError(result.fields?.reply ?? result.message);
      toast.success(reply.trim() ? 'Reply saved.' : 'Reply removed.');
      setReplying(false);
      router.refresh();
    });

  return (
    <article
      className="grid gap-3 rounded-card border border-line bg-surface p-4"
      aria-busy={busy || undefined}
    >
      <header className="flex flex-wrap items-start gap-x-3 gap-y-1">
        <span className="flex items-center gap-0.5" role="img" aria-label={`${review.rating} out of 5 stars`}>
          {[1, 2, 3, 4, 5].map((star) => (
            <Star
              key={star}
              aria-hidden
              className={star <= review.rating ? 'size-4 fill-neon text-neon' : 'size-4 text-line-strong'}
            />
          ))}
        </span>
        <span className="mr-auto min-w-0">
          <Link href={`/admin/products/${review.product.id}`} className="font-medium hover:text-accent-ink">
            {review.product.name}
          </Link>
          <span className="block text-muted type-small">
            {review.customer.name} · {review.customer.phone} · {formatDateTime(review.createdAt)}
          </span>
        </span>
        {review.orderItemId ? <Tag tone="good">Bought it</Tag> : <Tag>Not from an order</Tag>}
      </header>
      {review.title && <p className="font-medium">{review.title}</p>}
      {review.body ? (
        <p className="whitespace-pre-line type-body">{review.body}</p>
      ) : (
        <p className="text-muted type-small">Stars only, no text.</p>
      )}
      {review.images.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="Customer photos">
          {review.images.map((image) => (
            <li
              key={image.url}
              className="relative size-20 overflow-hidden rounded-control border border-line"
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
      {review.reply && !replying && (
        <div className="rounded-control border-l-2 border-neon bg-raised px-4 py-3 type-small">
          <p className="font-medium text-accent-ink">Your reply</p>
          <p className="whitespace-pre-line">{review.reply}</p>
        </div>
      )}
      {replying && (
        <div className="grid gap-2">
          <label htmlFor={`reply-${review.id}`} className="font-medium type-small">
            Reply, shown under the review
          </label>
          <Textarea
            id={`reply-${review.id}`}
            rows={3}
            maxLength={1000}
            value={reply}
            onChange={(event) => setReply(event.target.value)}
            autoFocus
            aria-invalid={error ? true : undefined}
          />
          {error && (
            <p role="alert" className="text-danger-ink type-small">
              {error}
            </p>
          )}
          <div className="flex gap-2">
            <Button size="sm" loading={busy} onClick={saveReply}>
              Save reply
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setReplying(false)}>
              Cancel
            </Button>
          </div>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {review.status !== 'APPROVED' && (
          <Button size="sm" disabled={busy} onClick={() => setStatus('APPROVED')}>
            <Check aria-hidden className="size-4" />{' '}
            {review.status === 'PENDING' ? 'Approve' : 'Show on the shop'}
          </Button>
        )}
        {review.status === 'APPROVED' && (
          <Button size="sm" variant="secondary" disabled={busy} onClick={() => setStatus('HIDDEN')}>
            <EyeOff aria-hidden className="size-4" /> Hide
          </Button>
        )}
        {review.status === 'PENDING' && (
          <Button size="sm" variant="ghost" disabled={busy} onClick={() => setStatus('REJECTED')}>
            <X aria-hidden className="size-4" /> Reject
          </Button>
        )}
        {!replying && (
          <Button size="sm" variant="ghost" onClick={() => setReplying(true)}>
            <MessageSquareReply aria-hidden className="size-4" /> {review.reply ? 'Edit reply' : 'Reply'}
          </Button>
        )}
      </div>
    </article>
  );
}

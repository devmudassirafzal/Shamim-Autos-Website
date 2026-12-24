import type { QuoteStatus } from '@/generated/prisma/enums';

export const QUOTE_STATUSES = [
  'NEW',
  'IN_REVIEW',
  'QUOTED',
  'ACCEPTED',
  'DECLINED',
  'CLOSED',
] as const satisfies readonly QuoteStatus[];

export const QUOTE_STATUS_LABEL: Record<QuoteStatus, string> = {
  NEW: 'New',
  IN_REVIEW: 'Looking into it',
  QUOTED: 'Price sent',
  ACCEPTED: 'Accepted',
  DECLINED: 'Declined',
  CLOSED: 'Closed',
};

export const quoteTone = (status: QuoteStatus) =>
  status === 'NEW'
    ? 'warn'
    : status === 'ACCEPTED'
      ? 'good'
      : status === 'DECLINED'
        ? 'bad'
        : status === 'CLOSED'
          ? 'muted'
          : 'info';

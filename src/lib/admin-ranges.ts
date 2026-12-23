import { addDays, pakistanDay, startOfDay } from './slots';

// Date ranges for the dashboard and the filtered lists it links to, in Pakistan time.

export const RANGES = ['today', 'week', 'month', '30d'] as const;
export type Range = (typeof RANGES)[number];

export const RANGE_LABEL: Record<Range, string> = {
  today: 'Today',
  week: 'Last 7 days',
  month: 'This month',
  '30d': 'Last 30 days',
};

export const isRange = (value: unknown): value is Range => RANGES.includes(value as Range);

/** When the range starts. Today starts at midnight in Pakistan; "this month" on the 1st. */
export function rangeStart(range: Range, now = new Date()): Date {
  const today = pakistanDay(now);
  if (range === 'today') return startOfDay(today);
  if (range === 'week') return startOfDay(addDays(today, -6));
  if (range === '30d') return startOfDay(addDays(today, -29));
  return startOfDay(`${today.slice(0, 8)}01`);
}

/** The last `count` days, oldest first, ending today. */
export const lastDays = (count: number, now = new Date()) =>
  Array.from({ length: count }, (_, index) => addDays(pakistanDay(now), index - count + 1));

import { addDays, pakistanDay } from './slots';

// The date range and grouping a report is for, read from the address so a report can be bookmarked.

export const GROUPS = ['day', 'week', 'month'] as const;
export type Group = (typeof GROUPS)[number];
export const GROUP_LABEL: Record<Group, string> = { day: 'By day', week: 'By week', month: 'By month' };

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const valid = (value: unknown): value is string =>
  typeof value === 'string' && DAY.test(value) && !Number.isNaN(Date.parse(value));

/** From and to are Pakistan days, both included. Wrong or missing values fall back to the last 30 days. */
export function reportRange(params: { from?: unknown; to?: unknown; group?: unknown }, now = new Date()) {
  const today = pakistanDay(now);
  let to = valid(params.to) && params.to <= today ? params.to : today;
  let from = valid(params.from) ? params.from : addDays(to, -29);
  if (from > to) [from, to] = [to, from];
  // At most two years, so one request never scans the whole history.
  if (from < addDays(to, -731)) from = addDays(to, -731);
  const days = Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000) + 1;
  const group: Group = GROUPS.includes(params.group as Group)
    ? (params.group as Group)
    : days > 120
      ? 'month'
      : days > 45
        ? 'week'
        : 'day';
  return { from, to, group, days };
}

export const PRESETS = [
  { label: 'Last 7 days', days: 7 },
  { label: 'Last 30 days', days: 30 },
  { label: 'Last 90 days', days: 90 },
  { label: 'Last 12 months', days: 365 },
] as const;

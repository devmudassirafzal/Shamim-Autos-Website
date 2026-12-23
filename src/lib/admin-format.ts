// Small formatting helpers for the admin, in Pakistan time.

const TIME_ZONE = 'Asia/Karachi';

export function timeAgo(date: Date, now = new Date()): string {
  const seconds = Math.round((now.getTime() - new Date(date).getTime()) / 1000);
  if (seconds < 60) return 'just now';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days} day${days === 1 ? '' : 's'} ago`;
  return formatDate(date);
}

export const formatDate = (date: Date) =>
  new Intl.DateTimeFormat('en-PK', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: TIME_ZONE,
  }).format(new Date(date));

export const formatDateTime = (date: Date) =>
  new Intl.DateTimeFormat('en-PK', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: TIME_ZONE,
  }).format(new Date(date));

/** "1,240" */
export const formatCount = (value: number) => new Intl.NumberFormat('en-PK').format(value);

const OFFSET_MS = 5 * 60 * 60 * 1000;
const LOCAL = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

/** A date for an `<input type="datetime-local">`, in Pakistan time: "2026-12-31T23:59". */
export const toPakistanInput = (date: Date | null | undefined) =>
  date ? new Date(new Date(date).getTime() + OFFSET_MS).toISOString().slice(0, 16) : '';

/** Reads a datetime-local value as Pakistan time. Null when empty or not a date. */
export function fromPakistanInput(text: string): Date | null {
  const match = LOCAL.exec(text.trim());
  if (!match) return null;
  const time = Date.parse(`${text.trim()}:00Z`);
  return Number.isNaN(time) ? null : new Date(time - OFFSET_MS);
}

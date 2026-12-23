import { describe, expect, it } from 'vitest';
import { buildIcs, escapeText, foldLine } from '@/lib/ics';

const event = {
  uid: 'BK-2026-000045@shamimautos',
  title: 'Oil change, Shamim Autos',
  startsAt: new Date('2026-12-28T05:00:00Z'),
  endsAt: new Date('2026-12-28T05:30:00Z'),
  description: 'Standard package; Corolla 2019\nBring your car 10 minutes early.',
  location: 'Shamim Autos & Decoration',
  url: 'https://example.com/bookings/BK-2026-000045?key=abc',
};

describe('calendar file', () => {
  const file = buildIcs(event, new Date('2026-12-23T10:00:00Z'));

  it('has one event in UTC with the right times', () => {
    expect(file.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n')).toBe(true);
    expect(file).toContain('\r\nDTSTART:20261228T050000Z\r\n');
    expect(file).toContain('\r\nDTEND:20261228T053000Z\r\n');
    expect(file).toContain('\r\nDTSTAMP:20261223T100000Z\r\n');
    expect(file).toContain('\r\nUID:BK-2026-000045@shamimautos\r\n');
    expect(file.match(/BEGIN:VEVENT/g)).toHaveLength(1);
    expect(file.endsWith('END:VCALENDAR\r\n')).toBe(true);
  });

  it('escapes commas, semicolons and line breaks', () => {
    expect(escapeText('a, b; c\\d\ne')).toBe('a\\, b\\; c\\\\d\\ne');
    expect(file).toContain('SUMMARY:Oil change\\, Shamim Autos');
  });

  it('keeps every line within 75 bytes, folding longer ones', () => {
    for (const line of file.split('\r\n'))
      expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    const long = `DESCRIPTION:${'ü'.repeat(60)}`;
    const folded = foldLine(long);
    expect(folded.split('\r\n ').join('')).toBe(long);
  });

  it('adds a reminder, and marks a cancelled booking as cancelled', () => {
    expect(file).toContain('TRIGGER:-PT2H');
    const cancelled = buildIcs({ ...event, cancelled: true, sequence: 2 });
    expect(cancelled).toContain('METHOD:CANCEL');
    expect(cancelled).toContain('STATUS:CANCELLED');
    expect(cancelled).toContain('SEQUENCE:2');
    expect(cancelled).not.toContain('VALARM');
  });
});

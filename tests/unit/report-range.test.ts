import { describe, expect, it } from 'vitest';
import { reportRange } from '@/lib/report-range';

// 24 Dec 2026, 22:00 in Pakistan.
const now = new Date('2026-12-24T17:00:00Z');

describe('reportRange', () => {
  it('defaults to the last 30 days by day', () => {
    expect(reportRange({}, now)).toEqual({ from: '2026-11-25', to: '2026-12-24', group: 'day', days: 30 });
  });

  it('uses Pakistan time for today', () => {
    expect(reportRange({}, new Date('2026-12-24T19:30:00Z')).to).toBe('2026-12-25');
  });

  it('swaps a range given backwards and stops at today', () => {
    expect(reportRange({ from: '2026-12-10', to: '2026-12-01' }, now)).toMatchObject({
      from: '2026-12-01',
      to: '2026-12-10',
    });
    expect(reportRange({ to: '2027-03-01' }, now).to).toBe('2026-12-24');
  });

  it('ignores dates that are not dates', () => {
    expect(reportRange({ from: '2026-13-45', to: "'; drop table" }, now)).toMatchObject({
      from: '2026-11-25',
      to: '2026-12-24',
    });
  });

  it('groups long ranges by week or month unless told otherwise', () => {
    expect(reportRange({ from: '2026-10-01' }, now).group).toBe('week');
    expect(reportRange({ from: '2026-01-01' }, now).group).toBe('month');
    expect(reportRange({ from: '2026-01-01', group: 'day' }, now).group).toBe('day');
    expect(reportRange({ group: 'year' }, now).group).toBe('day');
  });

  it('keeps a range to two years', () => {
    expect(reportRange({ from: '2015-01-01' }, now).from).toBe('2024-12-23');
  });
});

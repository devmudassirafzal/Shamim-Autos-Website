import { describe, expect, it } from 'vitest';
import {
  addDays,
  canChangeBooking,
  findSlot,
  pakistanDay,
  pakistanTime,
  type SlotQuery,
  type SlotRule,
  slotsForDay,
  slotsForDays,
  startOfDay,
  weekdayOf,
} from '@/lib/slots';

const MONDAY = '2026-12-28';
const FRIDAY = '2027-01-01';
const SUNDAY = '2026-12-27';
const OIL = 'oil';
const WRAP = 'wrap';
const BUSH = 'bush';

/** Pakistan time on a day, as a real moment. */
const at = (day: string, time: string) => new Date(`${day}T${time}:00+05:00`);

const rule = (weekday: number, start: string, end: string, extra: Partial<SlotRule> = {}): SlotRule => {
  const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
  return {
    serviceId: null,
    weekday,
    startMinute: minutes(start),
    endMinute: minutes(end),
    slotMinutes: 60,
    capacity: 1,
    ...extra,
  };
};

const query = (extra: Partial<SlotQuery> = {}): SlotQuery => ({
  serviceId: OIL,
  rules: [rule(1, '10:00', '13:00'), rule(5, '10:00', '12:30'), rule(5, '14:30', '17:00')],
  blocked: new Set(),
  taken: [],
  now: at('2026-12-20', '09:00'),
  minNoticeMinutes: 0,
  ...extra,
});

const times = (day: string, q: SlotQuery) => slotsForDay(day, q).map((slot) => slot.time);

describe('Pakistan dates', () => {
  it('is five hours ahead of UTC all year', () => {
    expect(startOfDay(MONDAY).toISOString()).toBe('2026-12-27T19:00:00.000Z');
    expect(pakistanDay(new Date('2026-12-27T19:30:00Z'))).toBe(MONDAY);
    expect(pakistanDay(new Date('2026-12-27T18:59:00Z'))).toBe(SUNDAY);
    expect(pakistanTime(new Date('2026-06-15T05:00:00Z'))).toBe('10:00');
  });

  it('knows weekdays and moves across months and years', () => {
    expect([weekdayOf(SUNDAY), weekdayOf(MONDAY), weekdayOf(FRIDAY)]).toEqual([0, 1, 5]);
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28');
  });
});

describe('working hours', () => {
  it('offers slots from opening time, and only slots that end by closing time', () => {
    expect(times(MONDAY, query())).toEqual(['10:00', '11:00', '12:00']);
    const half = query({ rules: [rule(1, '10:00', '12:30', { slotMinutes: 45 })] });
    expect(times(MONDAY, half)).toEqual(['10:00', '10:45', '11:30']);
  });

  it('keeps breaks closed and returns the slots in time order', () => {
    expect(times(FRIDAY, query())).toEqual(['10:00', '11:00', '14:30', '15:30']);
    const shuffled = query({ rules: [...query().rules].reverse() });
    expect(times(FRIDAY, shuffled)).toEqual(['10:00', '11:00', '14:30', '15:30']);
  });

  it('has nothing on days without rules', () => {
    expect(slotsForDay(SUNDAY, query())).toEqual([]);
  });

  it('gives each slot its real start and end', () => {
    const [first] = slotsForDay(MONDAY, query());
    expect(first!.startsAt.toISOString()).toBe('2026-12-28T05:00:00.000Z');
    expect(first!.endsAt.toISOString()).toBe('2026-12-28T06:00:00.000Z');
  });

  it("uses a service's own rules instead of the general ones", () => {
    const rules = [
      rule(1, '10:00', '13:00'),
      rule(1, '15:00', '17:00', { serviceId: WRAP, slotMinutes: 120 }),
    ];
    expect(times(MONDAY, query({ rules }))).toEqual(['10:00', '11:00', '12:00']);
    expect(times(MONDAY, query({ rules, serviceId: WRAP }))).toEqual(['15:00']);
  });
});

describe('blocked dates', () => {
  it('closes the whole day and nothing else', () => {
    const q = query({ blocked: new Set([MONDAY]) });
    expect(slotsForDay(MONDAY, q)).toEqual([]);
    expect(times(FRIDAY, q)).toHaveLength(4);
  });
});

describe('capacity', () => {
  const booking = (day: string, time: string, serviceId = OIL, minutes = 60) => {
    const startsAt = at(day, time);
    return { serviceId, startsAt, endsAt: new Date(startsAt.getTime() + minutes * 60_000) };
  };

  it('counts down the places and hides a slot once it is full', () => {
    const rules = [rule(1, '10:00', '12:00', { capacity: 2 })];
    const one = query({ rules, taken: [booking(MONDAY, '10:00')] });
    expect(slotsForDay(MONDAY, one).map(({ time, left }) => [time, left])).toEqual([
      ['10:00', 1],
      ['11:00', 2],
    ]);
    const two = query({ rules, taken: [booking(MONDAY, '10:00'), booking(MONDAY, '10:00')] });
    expect(times(MONDAY, two)).toEqual(['11:00']);
  });

  it('counts a long booking in every slot it covers', () => {
    const q = query({ taken: [booking(MONDAY, '10:00', OIL, 120)] });
    expect(times(MONDAY, q)).toEqual(['12:00']);
  });

  it('shares the general places between the services that use them', () => {
    const q = query({ serviceId: BUSH, taken: [booking(MONDAY, '11:00', OIL)] });
    expect(times(MONDAY, q)).toEqual(['10:00', '12:00']);
  });

  it('keeps places separate for a service with its own rules', () => {
    const rules = [rule(1, '10:00', '13:00'), rule(1, '10:00', '13:00', { serviceId: WRAP })];
    const q = query({ rules, taken: [booking(MONDAY, '10:00', WRAP)] });
    expect(times(MONDAY, q)).toEqual(['10:00', '11:00', '12:00']);
    expect(times(MONDAY, { ...q, serviceId: WRAP })).toEqual(['11:00', '12:00']);
  });

  it('ignores bookings on other days', () => {
    expect(times(MONDAY, query({ taken: [booking(FRIDAY, '10:00')] }))).toHaveLength(3);
  });
});

describe('notice and the booking window', () => {
  it('offers no slot in the past or closer than the notice', () => {
    expect(times(MONDAY, query({ now: at(MONDAY, '10:30') }))).toEqual(['11:00', '12:00']);
    expect(times(MONDAY, query({ now: at(MONDAY, '09:15'), minNoticeMinutes: 120 }))).toEqual(['12:00']);
    expect(times(MONDAY, query({ now: at(MONDAY, '13:00') }))).toEqual([]);
  });

  it('lists every day in the window, empty ones included', () => {
    const days = slotsForDays(SUNDAY, 6, query());
    expect(days.map(({ day }) => day)).toEqual([
      SUNDAY,
      MONDAY,
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
      FRIDAY,
    ]);
    expect(days.map(({ slots }) => slots.length)).toEqual([0, 3, 0, 0, 0, 4]);
  });

  it('finds a chosen slot only while it is still free', () => {
    expect(findSlot(at(MONDAY, '11:00'), query())?.time).toBe('11:00');
    expect(findSlot(at(MONDAY, '11:30'), query())).toBeUndefined();
    const full = query({
      taken: [{ serviceId: OIL, startsAt: at(MONDAY, '11:00'), endsAt: at(MONDAY, '12:00') }],
    });
    expect(findSlot(at(MONDAY, '11:00'), full)).toBeUndefined();
  });
});

describe('changing a booking', () => {
  const booking = { startsAt: at(MONDAY, '10:00'), status: 'CONFIRMED' };

  it('is allowed until the cut-off before the start', () => {
    expect(canChangeBooking(booking, at(SUNDAY, '22:00'), 12)).toBe(true);
    expect(canChangeBooking(booking, at(MONDAY, '09:00'), 12)).toBe(false);
    expect(canChangeBooking(booking, at(MONDAY, '09:00'), 0)).toBe(true);
  });

  it('is not allowed once the booking is cancelled, started or done', () => {
    for (const status of ['CANCELLED', 'IN_PROGRESS', 'COMPLETED', 'NO_SHOW'])
      expect(canChangeBooking({ ...booking, status }, at('2026-12-20', '09:00'), 12)).toBe(false);
  });
});

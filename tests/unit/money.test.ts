import { describe, expect, it } from 'vitest';
import { discountPercent, formatPaisa, rupees } from '@/lib/money';

describe('money', () => {
  it('formats rupees the way the brand writes them', () => {
    expect(formatPaisa(rupees(12500))).toBe('Rs 12,500');
    expect(formatPaisa(0)).toBe('Rs 0');
    expect(formatPaisa(-50000)).toBe('-Rs 500');
  });

  it('shows paisa only when there are some', () => {
    expect(formatPaisa(125050)).toBe('Rs 1,250.50');
  });

  it('turns rupees into whole paisa without float errors', () => {
    expect(rupees(19.99)).toBe(1999);
    expect(rupees(0.1 + 0.2)).toBe(30);
  });

  it('refuses fractions of a paisa', () => {
    expect(() => formatPaisa(10.5)).toThrow(RangeError);
    expect(() => rupees(Number.NaN)).toThrow(RangeError);
  });

  it('gives a discount only when the old price was higher', () => {
    expect(discountPercent(8000, 10000)).toBe(20);
    expect(discountPercent(10000, 10000)).toBeNull();
    expect(discountPercent(10000, null)).toBeNull();
  });
});

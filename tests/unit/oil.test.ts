import { describe, expect, it } from 'vitest';
import { bottlesNeeded, parseLitres } from '@/lib/oil';

describe('oil amounts', () => {
  it('reads bottle sizes', () => {
    expect(parseLitres('4 L')).toBe(4);
    expect(parseLitres('3.5 litres')).toBe(3.5);
    expect(parseLitres('1,5L')).toBe(1.5);
    expect(parseLitres('500 ml')).toBe(0.5);
    expect(parseLitres('Fully synthetic')).toBeNull();
    expect(parseLitres(undefined)).toBeNull();
  });

  it('never leaves the engine short', () => {
    expect(bottlesNeeded(4, 4)).toBe(1);
    expect(bottlesNeeded(4.2, 4)).toBe(2);
    expect(bottlesNeeded(2.7, 3)).toBe(1);
    expect(bottlesNeeded(3, 1)).toBe(3);
    expect(bottlesNeeded(0.3, 1)).toBe(1);
    expect(bottlesNeeded(3.5, null)).toBe(1);
  });
});

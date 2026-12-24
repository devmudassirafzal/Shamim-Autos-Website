import { describe, expect, it } from 'vitest';
import { ALL_CITIES, OTHER_CITY, provinceOf } from '@/config/cities';
import { CITIES } from '@/config/delivery';
import { customerWhatsappLink, fillTemplate, WHATSAPP_EVENTS } from '@/lib/order-messages';
import { nextStatuses, orderNumber, parseOrderNumber, statusPath } from '@/lib/order-status';
import { normalizeMobile } from '@/lib/phone';
import { checkoutSchema } from '@/schemas/checkout';

describe('mobile numbers', () => {
  it.each(['03336021857', '0333-6021857', '+92 333 6021857', '00923336021857', '3336021857'])(
    'reads %s',
    (input) => expect(normalizeMobile(input)).toBe('03336021857'),
  );
  it.each(['', '0333602185', '033360218577', '04235761234', 'call me'])('refuses "%s"', (input) =>
    expect(normalizeMobile(input)).toBeNull(),
  );
});

describe('order numbers', () => {
  it('writes and reads them', () => {
    expect(orderNumber(2026, 123)).toBe('SA-2026-000123');
    for (const typed of ['SA-2026-000123', 'sa 2026 000123', 'sa-2026-123', 'SA2026000123 '])
      expect(parseOrderNumber(typed), typed).toBe('SA-2026-000123');
    for (const typed of ['', '123', 'SB-2026-000123']) expect(parseOrderNumber(typed), typed).toBeNull();
  });
});

describe('status flow', () => {
  const cod = { paymentMethod: 'COD', paymentStatus: 'UNPAID', deliveryMethod: 'COURIER' } as const;
  const transfer = { ...cod, paymentMethod: 'JAZZCASH' } as const;

  it('shows the payment step only for manual payments', () => {
    expect(statusPath(cod)).toEqual(['PENDING', 'CONFIRMED', 'PACKED', 'SHIPPED', 'DELIVERED']);
    expect(statusPath({ ...transfer, deliveryMethod: 'PICKUP' })).toEqual([
      'PENDING',
      'PAYMENT_VERIFIED',
      'CONFIRMED',
      'PACKED',
      'READY_FOR_PICKUP',
      'DELIVERED',
    ]);
  });
  it('never confirms a transfer that was not paid', () => {
    expect(nextStatuses('PENDING', transfer)).toEqual(['CANCELLED']);
    expect(nextStatuses('PENDING', cod)).toContain('CONFIRMED');
  });
  it('cannot cancel what has already left, or change a finished order', () => {
    expect(nextStatuses('SHIPPED', cod)).toEqual(['DELIVERED', 'RETURNED']);
    expect(nextStatuses('CANCELLED', cod)).toEqual([]);
  });
});

describe('WhatsApp updates', () => {
  const values = {
    name: 'Ali',
    number: 'SA-2026-000001',
    total: 'Rs 500',
    payment: 'COD',
    courier: 'TCS',
    tracking: '123',
    refund: 'Rs 500',
    link: 'https://x.test',
  };
  it('fills every default template completely', () => {
    for (const template of Object.values(WHATSAPP_EVENTS))
      expect(fillTemplate(template, values)).not.toMatch(/[{}]/);
  });
  it('removes placeholders it does not know', () => {
    expect(fillTemplate('Hi {name} {typo} bye', values)).toBe('Hi Ali bye');
  });
  it('writes to the customer in international format', () => {
    expect(customerWhatsappLink('03001234567', 'Hi')).toBe('https://wa.me/923001234567?text=Hi');
  });
});

describe('cities', () => {
  it('has no repeats, and a province for each', () => {
    expect(new Set(ALL_CITIES).size).toBe(ALL_CITIES.length);
    for (const city of ALL_CITIES) expect(provinceOf(city), city).toBeTruthy();
  });
  it('includes every city on the product page', () => {
    for (const city of CITIES) if (city !== OTHER_CITY) expect(ALL_CITIES, city).toContain(city);
  });
});

describe('checkout form', () => {
  const valid = {
    name: 'Ali Khan',
    phone: '0300 1234567',
    email: '',
    delivery: 'COURIER',
    city: 'Lahore',
    town: '',
    address: 'House 5, Street 2, Model Town',
    landmark: '',
    notes: '',
    payment: 'COD',
    terms: true,
  };
  const wrong = (changes: object) =>
    checkoutSchema.safeParse({ ...valid, ...changes }).error?.issues.map((issue) => issue.path[0]);

  it('cleans the mobile number', () => expect(checkoutSchema.parse(valid).phone).toBe('03001234567'));
  it('points at the wrong field', () => {
    expect(wrong({ phone: '042123' })).toEqual(['phone']);
    expect(wrong({ email: 'ali@' })).toEqual(['email']);
    expect(wrong({ city: '' })).toEqual(['city']);
    expect(wrong({ city: OTHER_CITY })).toEqual(['town']);
    expect(wrong({ address: 'x' })).toEqual(['address']);
    expect(wrong({ terms: false })).toEqual(['terms']);
  });
  it('needs no address for pickup', () =>
    expect(wrong({ delivery: 'PICKUP', city: '', address: '' })).toBeUndefined());
});

import { describe, expect, it } from 'vitest';
import { changedFields } from '@/lib/activity';
import { can, isStaffRole } from '@/lib/admin-roles';
import { lastDays, rangeStart } from '@/lib/admin-ranges';
import { parseRupees, rupeesInput } from '@/lib/money';
import { adjustPrice, currentPrice, saleRunning } from '@/lib/pricing';
import {
  applyMapping,
  crossCheck,
  guessMapping,
  type Lookups,
  missingRequired,
  parseCsv,
  parseFits,
  toCsv,
  validateRow,
} from '@/lib/product-import';
import { cleanRichText, richTextPlain } from '@/lib/rich-text';
import { base32Decode, base32Encode, checkTotp, hotp, totp } from '@/lib/totp';

describe('two-step codes', () => {
  // RFC 4226 and RFC 6238 test vectors, with the key "12345678901234567890".
  const key = base32Encode(Buffer.from('12345678901234567890'));

  it('encodes base32 both ways', () => {
    expect(key).toBe('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ');
    expect(base32Decode(key.toLowerCase()).toString()).toBe('12345678901234567890');
  });

  it('matches the RFC vectors', () => {
    expect([0, 1, 2, 9].map((counter) => hotp(base32Decode(key), counter))).toEqual([
      '755224',
      '287082',
      '359152',
      '520489',
    ]);
    expect(totp(key, 59_000, 8)).toBe('94287082');
    expect(totp(key, 1_111_111_109_000, 8)).toBe('07081804');
    expect(totp(key, 1_234_567_890_000, 8)).toBe('89005924');
  });

  it('accepts one step of clock drift, and nothing else', () => {
    const now = 1_700_000_000_000;
    expect(checkTotp(key, totp(key, now), now)).toBe(true);
    expect(checkTotp(key, totp(key, now - 30_000), now)).toBe(true);
    expect(checkTotp(key, totp(key, now + 30_000), now)).toBe(true);
    expect(checkTotp(key, totp(key, now - 90_000), now)).toBe(false);
    expect(checkTotp(key, '12345', now)).toBe(false);
    expect(checkTotp(key, 'abcdef', now)).toBe(false);
  });
});

describe('admin roles', () => {
  it('gives each role its areas', () => {
    expect(can('STAFF', 'orders')).toBe(true);
    expect(can('STAFF', 'bookings')).toBe(true);
    expect(can('STAFF', 'catalogue')).toBe(false);
    expect(can('STAFF', 'money')).toBe(false);
    expect(can('MANAGER', 'catalogue')).toBe(true);
    expect(can('MANAGER', 'customers')).toBe(true);
    expect(can('MANAGER', 'demo')).toBe(false);
    expect(can('MANAGER', 'activity')).toBe(false);
    expect(can('OWNER', 'demo')).toBe(true);
    expect(can('OWNER', 'settings')).toBe(true);
  });

  it('shuts out customers and missing roles', () => {
    expect(can('CUSTOMER', 'dashboard')).toBe(false);
    expect(can(null, 'dashboard')).toBe(false);
    expect(isStaffRole('CUSTOMER')).toBe(false);
    expect(isStaffRole('MANAGER')).toBe(true);
  });
});

describe('sale prices', () => {
  const price = {
    regularPaisa: 500_000,
    salePaisa: 450_000,
    saleStartsAt: new Date('2026-12-01T00:00:00Z'),
    saleEndsAt: new Date('2026-12-10T00:00:00Z'),
  };

  it('runs only between its dates', () => {
    expect(saleRunning(price, new Date('2026-11-30T23:59:59Z'))).toBe(false);
    expect(saleRunning(price, new Date('2026-12-05T00:00:00Z'))).toBe(true);
    expect(saleRunning(price, new Date('2026-12-10T00:00:00Z'))).toBe(false);
    expect(currentPrice(price, new Date('2026-12-05T00:00:00Z'))).toEqual({
      pricePaisa: 450_000,
      compareAtPaisa: 500_000,
    });
    expect(currentPrice(price, new Date('2026-12-11T00:00:00Z'))).toEqual({
      pricePaisa: 500_000,
      compareAtPaisa: null,
    });
  });

  it('runs for ever without dates, and never when it is not lower', () => {
    expect(saleRunning({ ...price, saleStartsAt: null, saleEndsAt: null })).toBe(true);
    expect(saleRunning({ ...price, salePaisa: 500_000, saleStartsAt: null, saleEndsAt: null })).toBe(false);
    expect(saleRunning({ ...price, salePaisa: null })).toBe(false);
  });
});

describe('bulk price changes', () => {
  it('rounds percentages to whole rupees', () => {
    expect(adjustPrice(1_234_500, { kind: 'percent', direction: 'down', amount: 10 })).toBe(1_111_100);
    expect(adjustPrice(1_000_000, { kind: 'percent', direction: 'up', amount: 15 })).toBe(1_150_000);
  });

  it('adds or takes off a fixed amount, never below Rs 1', () => {
    expect(adjustPrice(100_000, { kind: 'fixed', direction: 'up', amount: 50_000 })).toBe(150_000);
    expect(adjustPrice(100_000, { kind: 'fixed', direction: 'down', amount: 200_000 })).toBe(100);
    expect(adjustPrice(5_000, { kind: 'percent', direction: 'down', amount: 90 })).toBe(500);
    expect(adjustPrice(150, { kind: 'percent', direction: 'down', amount: 90 })).toBe(100);
  });
});

describe('rupee inputs', () => {
  it('reads what staff type, without float maths', () => {
    expect(parseRupees('12,500')).toBe(1_250_000);
    expect(parseRupees('Rs 99.5')).toBe(9_950);
    expect(parseRupees('rs. 0.07')).toBe(7);
    expect(parseRupees('19.99')).toBe(1_999);
    expect(parseRupees('1.234')).toBeNull();
    expect(parseRupees('-5')).toBeNull();
    expect(parseRupees('')).toBeNull();
    expect(parseRupees('twelve')).toBeNull();
  });

  it('writes paisa back as text', () => {
    expect(rupeesInput(1_250_000)).toBe('12500');
    expect(rupeesInput(9_950)).toBe('99.50');
  });
});

describe('activity changes', () => {
  it('keeps only the fields that changed', () => {
    expect(changedFields({ a: 1, b: 'x', c: [1] }, { a: 1, b: 'y', c: [1], d: true })).toEqual({
      before: { b: 'x', d: null },
      after: { b: 'y', d: true },
    });
    expect(changedFields({ a: null }, { a: undefined })).toBeNull();
  });
});

describe('dashboard ranges', () => {
  // 23 Dec 2026, 02:00 in Pakistan is still 22 Dec in UTC.
  const now = new Date('2026-12-22T21:00:00Z');
  it('starts at midnight in Pakistan', () => {
    expect(rangeStart('today', now).toISOString()).toBe('2026-12-22T19:00:00.000Z');
    expect(rangeStart('month', now).toISOString()).toBe('2026-11-30T19:00:00.000Z');
    expect(rangeStart('week', now).toISOString()).toBe('2026-12-16T19:00:00.000Z');
  });
  it('lists the last days oldest first', () => {
    expect(lastDays(3, now)).toEqual(['2026-12-21', '2026-12-22', '2026-12-23']);
  });
});

describe('description cleaning', () => {
  it('keeps the allowed formatting and drops the rest', () => {
    const doc = {
      type: 'doc',
      content: [
        { type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: 'Fits' }] },
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'Bold', marks: [{ type: 'bold' }, { type: 'strike' }] }],
        },
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: 'Bad link',
              marks: [{ type: 'link', attrs: { href: 'javascript:alert(1)' } }],
            },
          ],
        },
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: 'Good link',
              marks: [{ type: 'link', attrs: { href: 'https://example.com', onclick: 'x' } }],
            },
          ],
        },
        { type: 'image', attrs: { src: 'https://example.com/x.png' } },
        { type: 'table', content: [{ type: 'text', text: 'hidden' }] },
      ],
    };
    expect(cleanRichText(doc)).toEqual({
      type: 'doc',
      content: [
        { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Fits' }] },
        { type: 'paragraph', content: [{ type: 'text', text: 'Bold', marks: [{ type: 'bold' }] }] },
        { type: 'paragraph', content: [{ type: 'text', text: 'Bad link' }] },
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: 'Good link',
              marks: [{ type: 'link', attrs: { href: 'https://example.com' } }],
            },
          ],
        },
      ],
    });
  });

  it('treats an empty or broken description as none', () => {
    expect(cleanRichText({ type: 'doc', content: [{ type: 'paragraph' }] })).toBeNull();
    expect(cleanRichText('<script>')).toBeNull();
    expect(cleanRichText({ type: 'paragraph', content: [{ type: 'text', text: 'x' }] })).toBeNull();
    expect(
      richTextPlain(
        cleanRichText({
          type: 'doc',
          content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Hi' }] }],
        }),
      ),
    ).toBe('Hi');
  });
});

describe('product import', () => {
  const lookups: Lookups = {
    categories: new Map([
      ['spare-parts/filters', 'cat-filters'],
      ['filters', 'cat-filters'],
    ]),
    brands: new Map([['bosch', 'brand-bosch']]),
    models: new Map([
      ['toyota corolla', { id: 'm-corolla', yearFrom: 1996, yearTo: null }],
      ['suzuki mehran', { id: 'm-mehran', yearFrom: 1989, yearTo: 2019 }],
    ]),
  };
  const headers = [
    'SKU',
    'Product name',
    'Option name',
    'Category',
    'Price (Rs)',
    'Sale price (Rs)',
    'Stock',
    'Status',
    'Fits cars',
    'Specifications',
    'Picture links',
  ];
  const mapping = guessMapping(headers);
  const row = (cells: string[], line = 2) => validateRow(applyMapping(cells, mapping), line, lookups);

  it('reads CSV with quotes, commas, line breaks and a byte-order mark', () => {
    expect(parseCsv('\uFEFFa,b\r\n"x, y","say ""hi""\nthere"\r\n\r\n')).toEqual([
      ['a', 'b'],
      ['x, y', 'say "hi"\nthere'],
    ]);
  });

  it('writes CSV that spreadsheets cannot run as formulas', () => {
    expect(toCsv([['=SUM(A1)', '-5', 'a,b', null]])).toBe('\uFEFF\'=SUM(A1),-5,"a,b",\r\n');
  });

  it('matches headings to fields', () => {
    expect(mapping).toMatchObject({
      sku: 0,
      name: 1,
      option: 2,
      category: 3,
      price: 4,
      salePrice: 5,
      stock: 6,
      status: 7,
      fits: 8,
      specs: 9,
      images: 10,
    });
    expect(missingRequired(mapping)).toEqual([]);
    expect(missingRequired({})).toContain('SKU');
  });

  it('turns a good row into a product row', () => {
    const result = row([
      'oil-1',
      'Oil Filter',
      '',
      'Spare-Parts/Filters/',
      '1,250',
      '999',
      '12',
      'published',
      'Toyota Corolla 2014-2020 | Suzuki Mehran',
      'Thread: M20 | Height: 80 mm',
      'https://example.com/a.jpg',
    ]);
    expect(result.errors).toEqual([]);
    expect(result.row).toMatchObject({
      sku: 'oil-1',
      slug: 'oil-filter',
      option: 'Standard',
      categoryId: 'cat-filters',
      pricePaisa: 125_000,
      salePaisa: 99_900,
      stock: 12,
      status: 'ACTIVE',
      fits: [
        { modelId: 'm-corolla', yearFrom: 2014, yearTo: 2020 },
        { modelId: 'm-mehran', yearFrom: 1989, yearTo: 2019 },
      ],
      specs: [
        { name: 'Thread', value: 'M20' },
        { name: 'Height', value: '80 mm' },
      ],
      images: ['https://example.com/a.jpg'],
    });
  });

  it('explains every problem in a bad row', () => {
    const result = row([
      'bad sku!',
      '',
      '',
      'nowhere',
      'abc',
      '5',
      '-1',
      'maybe',
      'Tesla Model 3',
      'no colon',
      'http://example.com/a.jpg',
    ]);
    expect(result.row).toBeNull();
    expect(result.errors).toEqual(
      expect.arrayContaining([
        'SKU may only use letters, numbers, dots, dashes and slashes.',
        'Product name is empty.',
        'Unknown category "nowhere". Use its path, like decoration/lighting.',
        'Price must be at least Rs 1, like 12500.',
        'Stock must be a whole number.',
        'Status must be draft, published or archived.',
        'Unknown car "Tesla Model 3". Use the make and model as listed under Vehicles.',
        'Spec "no colon" needs a name and value, like "Voltage: 12 V".',
        'Picture link "http://example.com/a.jpg" must start with https://',
      ]),
    );
    expect(row(['A1', 'Wiper', '', 'filters', '500', '600']).errors).toContain(
      'Sale price must be lower than the price.',
    );
  });

  it('reads open-ended and single years', () => {
    const errors: string[] = [];
    expect(parseFits('Toyota Corolla 2016- ; toyota  corolla 2012', lookups.models, errors)).toEqual([
      { modelId: 'm-corolla', yearFrom: 2016, yearTo: null },
      { modelId: 'm-corolla', yearFrom: 2012, yearTo: 2012 },
    ]);
    parseFits('Suzuki Mehran 2010-2005', lookups.models, errors);
    expect(errors).toEqual(['"Suzuki Mehran 2010-2005": the last year is before the first.']);
  });

  it('finds repeated SKUs and one address with two names', () => {
    const results = crossCheck([
      row(['A1', 'Wiper Blade', '22 inch', 'filters', '500'], 2),
      row(['a1', 'Wiper Blade', '24 inch', 'filters', '550'], 3),
      row(['A3', 'Wiper  Blade', '26 inch', 'filters', '600'], 4),
      row(['A4', 'Wiper Blade', '28 inch', 'filters', '650'], 5),
    ]);
    expect(results[0]!.row).not.toBeNull();
    expect(results[1]!.errors).toEqual(['SKU also on line 2.']);
    expect(results[2]!.errors[0]).toMatch(/is used by "Wiper Blade" too/);
    expect(results[3]!.row?.slug).toBe('wiper-blade');
  });
});

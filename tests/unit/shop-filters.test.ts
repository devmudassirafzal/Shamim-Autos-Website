import { describe, expect, it } from 'vitest';
import {
  filterChips,
  filterHref,
  filtersToParams,
  MAX_PAGE,
  noResultsMessage,
  parseFilters,
} from '@/lib/shop-filters';
import {
  listingQuery,
  refineConditions,
  scopeConditions,
  searchCondition,
  searchTokens,
  typoThreshold,
} from '@/server/product-query';

describe('parseFilters', () => {
  it('uses defaults for an empty address', () => {
    const filters = parseFilters({});
    expect(filters).toMatchObject({
      q: '',
      brands: [],
      condition: null,
      minPrice: null,
      maxPrice: null,
      sort: 'popular',
      view: 'grid',
      page: 1,
      vehicle: null,
      allParts: false,
    });
  });

  it('reads every filter', () => {
    const filters = parseFilters({
      brand: 'bosch,denso',
      condition: 'used',
      min: '500',
      max: '9000',
      stock: '1',
      sale: '1',
      sort: 'price-desc',
      view: 'list',
      page: '3',
      make: 'suzuki',
      model: 'cultus',
      year: '2018',
      fit: 'all',
    });
    expect(filters).toMatchObject({
      brands: ['bosch', 'denso'],
      condition: 'used',
      minPrice: 500,
      maxPrice: 9000,
      inStock: true,
      onSale: true,
      sort: 'price-desc',
      view: 'list',
      page: 3,
      vehicle: { make: 'Suzuki', model: 'Cultus', year: 2018 },
      allParts: true,
    });
  });

  it('ignores malformed values instead of failing', () => {
    const filters = parseFilters({
      brand: 'bosch,<script>',
      condition: 'broken',
      min: '-5',
      max: 'abc',
      sort: 'cheapest',
      page: '0',
      year: '2018',
      make: 'suzuki',
    });
    expect(filters).toMatchObject({
      brands: ['bosch'],
      condition: null,
      minPrice: null,
      maxPrice: null,
      sort: 'popular',
      page: 1,
      vehicle: null,
    });
  });

  it('swaps a reversed price range and caps the page', () => {
    expect(parseFilters({ min: '9000', max: '500' })).toMatchObject({ minPrice: 500, maxPrice: 9000 });
    expect(parseFilters({ page: '9999' }).page).toBe(MAX_PAGE);
  });

  it('sorts search results by relevance, and only reads ?category= on the search page', () => {
    expect(parseFilters({ q: 'pads' }, { search: true }).sort).toBe('relevance');
    expect(parseFilters({ sort: 'relevance' }).sort).toBe('popular');
    expect(parseFilters({ q: 'x', category: 'spare-parts/filters' }, { search: true }).category).toBe(
      'spare-parts/filters',
    );
    expect(parseFilters({ category: 'spare-parts/filters' }).category).toBeNull();
    expect(parseFilters({ category: '../etc' }, { search: true }).category).toBeNull();
  });
});

describe('filtersToParams and filterHref', () => {
  it('round-trips through the address and leaves defaults out', () => {
    const params = {
      brand: 'denso,bosch',
      min: '500',
      stock: '1',
      make: 'suzuki',
      model: 'cultus',
      year: '2018',
      page: '2',
    };
    const query = filtersToParams(parseFilters(params)).toString();
    expect(query).toBe('make=suzuki&model=cultus&year=2018&brand=bosch%2Cdenso&min=500&stock=1&page=2');
    expect(parseFilters(Object.fromEntries(new URLSearchParams(query)))).toEqual(parseFilters(params));
    expect(filtersToParams(parseFilters({})).toString()).toBe('');
  });

  it('goes back to page 1 when a filter changes', () => {
    const filters = parseFilters({ page: '4', brand: 'bosch' });
    expect(filterHref('/shop', filters, { onSale: true })).toBe('/shop?brand=bosch&sale=1');
    expect(filterHref('/shop', filters, { page: 5 })).toBe('/shop?brand=bosch&page=5');
    expect(filterHref('/shop', parseFilters({}), {})).toBe('/shop');
  });
});

describe('filterChips', () => {
  it('makes one removable chip per active filter, with brand names', () => {
    const filters = parseFilters({
      brand: 'bosch,denso',
      min: '1000',
      max: '5000',
      sale: '1',
      condition: 'new',
    });
    const chips = filterChips(filters, { bosch: 'Bosch' });
    expect(chips.map((chip) => chip.label)).toEqual([
      'Bosch',
      'denso',
      'New',
      'Rs 1,000 to Rs 5,000',
      'On sale',
    ]);
    expect(chips[0]!.patch).toEqual({ brands: ['denso'] });
    expect(filterChips(parseFilters({ max: '2000' }))[0]!.label).toBe('Up to Rs 2,000');
  });

  it('puts the search, category and car into the WhatsApp message', () => {
    const filters = parseFilters({ brand: 'bosch', stock: '1' });
    const message = noResultsMessage(
      filters,
      'Brake System',
      { make: 'Suzuki', model: 'Cultus', year: 2018 },
      { bosch: 'Bosch' },
    );
    expect(message).toContain('Brake System, for my Suzuki Cultus 2018, Bosch, In stock');
  });
});

describe('product search SQL', () => {
  it('makes years optional when there are other words', () => {
    expect(searchTokens('Corolla 2018 brake pads')).toEqual({
      required: ['corolla', 'brake', 'pads'],
      optional: ['2018'],
    });
    expect(searchTokens('2018')).toEqual({ required: ['2018'], optional: [] });
    expect(searchTokens('  ')).toEqual({ required: [], optional: [] });
  });

  it('allows typos in words but not in codes and numbers', () => {
    const sql = searchCondition('brke DEMOPN0014')!;
    expect(sql.sql).toContain('word_similarity');
    expect(sql.values).toContain('brke');
    // The part number is matched exactly, never by similarity.
    expect(sql.values.filter((value) => value === 'demopn0014')).toHaveLength(0);
    expect(sql.values).toContain('%demopn0014%');
    expect(typoThreshold('brke')).toBeLessThan(typoThreshold('spoilr'));
  });

  it('never puts user input into the SQL text', () => {
    const evil = 'pads\'; DROP TABLE "Product"; --';
    const query = listingQuery(
      { filters: parseFilters({ q: evil }, { search: true }), categoryPath: "x' OR 1=1", vehicle: null },
      12,
    );
    expect(query.sql).not.toContain('DROP TABLE');
    expect(query.sql).not.toContain('1=1');
  });

  it('hides parts listed only for other cars unless all parts were asked for', () => {
    const vehicle = { make: 'Suzuki', model: 'Cultus', year: 2018 };
    const scoped = scopeConditions({ filters: parseFilters({}), categoryPath: null, vehicle });
    expect(scoped.map((part) => part.sql).join(' ')).toContain('ProductCompatibility');
    const all = scopeConditions({ filters: parseFilters({ fit: 'all' }), categoryPath: null, vehicle });
    expect(all.map((part) => part.sql).join(' ')).not.toContain('ProductCompatibility');
  });

  it('turns sidebar filters into conditions, prices in paisa', () => {
    const conditions = refineConditions(
      parseFilters({ brand: 'bosch', min: '500', max: '900', stock: '1', sale: '1', condition: 'used' }),
    );
    expect(conditions).toHaveLength(6);
    expect(conditions.flatMap((part) => part.values)).toEqual(
      expect.arrayContaining(['bosch', 50_000, 90_000, 'USED']),
    );
  });

  it('loads every page up to the current one for "Load more"', () => {
    const query = listingQuery(
      { filters: parseFilters({ page: '3' }), categoryPath: 'spare-parts', vehicle: null },
      12,
    );
    expect(query.values.at(-1)).toBe(36);
    expect(query.values).toEqual(expect.arrayContaining(['spare-parts', 'spare-parts/%']));
  });
});

import { describe, expect, it } from 'vitest';
import { DEPARTMENTS } from '@/config/categories';
import { FOOTER_COLUMNS, MAIN_LINKS, PLANNED_PAGES } from '@/config/navigation';
import { whatsappLink } from '@/config/site';
import { VEHICLES } from '@/config/vehicles';
import { slugify } from '@/lib/utils';
import { DEMO_PRODUCTS } from '../../prisma/demo-products';

// Every category path in the config, as served by /shop/[...slug].
const CATEGORY_PAGES = new Set(
  DEPARTMENTS.flatMap((department) => [
    `/shop/${department.slug}`,
    ...department.children.flatMap((child) => [
      `/shop/${department.slug}/${child.slug}`,
      ...child.children.map((leaf) => `/shop/${department.slug}/${child.slug}/${leaf.slug}`),
    ]),
  ]),
);
// Pages with their own route in src/app.
const BUILT_PAGES = new Set([
  '/',
  '/shop',
  '/search',
  '/wishlist',
  '/compare',
  '/cart',
  '/checkout',
  '/track',
  '/services',
  '/services/oil-change',
  '/services/turning',
  '/services/decoration',
  '/lookbook',
  '/about',
  '/faq',
  '/blog',
  '/policies/delivery',
  '/policies/returns',
  '/policies/warranty',
  '/policies/privacy',
  '/policies/terms',
  '/account',
]);
const hasPage = (href: string) =>
  BUILT_PAGES.has(href) || CATEGORY_PAGES.has(href) || PLANNED_PAGES.has(href);

describe('catalogue data', () => {
  it('has 40 demo parts and 20 demo decoration items with unique addresses', () => {
    expect(DEMO_PRODUCTS.filter((item) => item.category.startsWith('spare-parts/'))).toHaveLength(40);
    expect(DEMO_PRODUCTS.filter((item) => item.category.startsWith('decoration/'))).toHaveLength(20);
    expect(new Set(DEMO_PRODUCTS.map((item) => slugify(item.name))).size).toBe(60);
  });

  it('only discounts from a higher price', () => {
    for (const item of DEMO_PRODUCTS) if (item.was) expect(item.was, item.name).toBeGreaterThan(item.price);
  });

  it('puts every demo product in a real category', () => {
    for (const { category } of DEMO_PRODUCTS)
      expect(CATEGORY_PAGES.has(`/shop/${category}`), category).toBe(true);
  });

  it('matches every fit to a known model and its years', () => {
    const models = VEHICLES.flatMap((make) =>
      make.models.map((model) => ({ ...model, car: `${make.name} ${model.name}` })),
    );
    for (const fit of DEMO_PRODUCTS.flatMap((item) => item.fits)) {
      const [, car, from, to] = /^(.+) (\d{4})-(\d{4})?$/.exec(fit)!;
      const model = models.find((entry) => entry.car === car);
      expect(model, fit).toBeDefined();
      expect(Number(from), fit).toBeGreaterThanOrEqual(model!.from);
      if (model!.to) expect(Number(to), fit).toBeLessThanOrEqual(model!.to);
    }
  });

  it('covers the 12 makes and both departments', () => {
    expect(VEHICLES).toHaveLength(12);
    expect(DEPARTMENTS.map((item) => item.children.length)).toEqual([11, 6]);
  });
});

describe('links', () => {
  it('has a page behind every menu and footer link', () => {
    const links = [...MAIN_LINKS, ...FOOTER_COLUMNS.flatMap((column) => column.links)];
    for (const { href } of links) expect(hasPage(href), href).toBe(true);
  });

  it('keeps built pages out of the placeholder list', () => {
    for (const href of [...BUILT_PAGES, ...CATEGORY_PAGES]) expect(PLANNED_PAGES.has(href), href).toBe(false);
  });

  it('builds a valid WhatsApp link', () => {
    const link = new URL(whatsappLink());
    expect(link.origin + link.pathname).toBe('https://wa.me/923336021857');
    expect(link.searchParams.get('text')).toBe('Hi Shamim Autos, I need help with...');
  });
});

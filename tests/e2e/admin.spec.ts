import { randomUUID } from 'node:crypto';
import path from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

// Signs in with the owner account from ADMIN_EMAIL / ADMIN_PASSWORD (the seed creates it) and creates real
// products, so only run it against a test database.

const email = process.env.ADMIN_EMAIL;
const password = process.env.ADMIN_PASSWORD;
const random = (count: number) => Math.floor(Math.random() * count);
const picture = path.join(process.cwd(), 'public/placeholders/brake-system-1.webp');

test.use({ contextOptions: { reducedMotion: 'reduce' } });
test.describe.configure({ timeout: 120_000 });
test.skip(!email || !password, 'Set ADMIN_EMAIL and ADMIN_PASSWORD to the seeded owner account.');

test.beforeEach(async ({ context }) => {
  await context.setExtraHTTPHeaders({ 'x-forwarded-for': `10.77.${random(250)}.${random(250)}` });
});

async function signIn(page: Page, next = '/admin') {
  await page.goto(`/admin/login?next=${encodeURIComponent(next)}`);
  await page.getByLabel('Email or mobile number').fill(email!);
  await page.getByLabel('Password').fill(password!);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL((url) => url.pathname === next);
}

async function accessible(page: Page, name: string) {
  await page.waitForLoadState('networkidle');
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow, `${name}: sideways scroll`).toBe(0);
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
  expect
    .soft(
      violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.target).join(' | ')}`),
      name,
    )
    .toEqual([]);
}

test('the admin is closed to visitors', async ({ page }) => {
  await page.goto('/admin/products');
  await expect(page).toHaveURL(/\/admin\/login\?next=%2Fadmin%2Fproducts/);
  const upload = await page.request.post('/admin/upload', {
    multipart: { folder: 'products', width: '1', height: '1' },
  });
  expect(upload.status()).toBe(401);
  const file = await page.request.get('/admin/products-file?kind=export&format=csv');
  expect([403, 404]).toContain(file.status());
});

test('admin pages work at every width', async ({ page }) => {
  test.setTimeout(300_000);
  await signIn(page);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  for (const url of [
    '/admin',
    '/admin/products',
    '/admin/products/new',
    '/admin/categories',
    '/admin/inventory',
    '/admin/reviews',
    '/admin/activity',
    '/admin/demo-data',
    '/admin/orders',
    '/admin/bookings',
    '/admin/bookings/new',
    '/admin/bookings/settings',
    '/admin/quotes',
    '/admin/customers',
    '/admin/coupons',
    '/admin/shipping',
    '/admin/payment-settings',
    '/admin/content',
    '/admin/content/home',
    '/admin/reports',
    '/admin/staff',
    '/admin/settings',
    '/admin/account',
    '/admin/search?q=brake',
  ]) {
    await page.goto(url);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await accessible(page, url);
  }
});

test('creates a product with a picture and car fits, and shows it in the shop', async ({ page }) => {
  const width = page.viewportSize()!.width;
  test.skip(width !== 360 && width !== 1440, 'Same code at every width; checked on a phone and a desktop');
  const name = `E2E Brake Pads ${randomUUID().slice(0, 6)}`;
  const sku = `E2E-${randomUUID().slice(0, 8).toUpperCase()}`;

  await signIn(page, '/admin/products/new');
  await page.getByLabel('Product name').fill(name);
  const category = await page
    .locator('#categoryId option')
    .evaluateAll(
      (options) =>
        (options as HTMLOptionElement[]).find((option) => option.textContent?.includes('Brake System'))
          ?.value,
    );
  await page.locator('#categoryId').selectOption(category!);
  await page.getByLabel('SKU', { exact: true }).fill(sku);
  await page.getByLabel('Price (Rs)', { exact: true }).fill('4,500');
  await page.getByRole('button', { name: 'Add a sale price' }).click();
  await page.getByLabel('Sale price (Rs)').fill('3999');
  await page.getByLabel('In stock').fill('7');

  // Picture: uploaded, then described.
  await page.locator('input[type="file"]').setInputFiles(picture);
  await expect(page.getByRole('button', { name: 'Remove picture 1' })).toBeVisible({ timeout: 20_000 });

  // Fits a Corolla from 2014 to 2020.
  await page.getByLabel('Find cars').fill('corolla');
  await page.getByRole('list', { name: 'Matching cars' }).getByRole('checkbox').first().check();
  const fits = page.getByRole('region', { name: 'Cars this product fits' });
  await fits.getByLabel(/first year/).fill('2014');
  await fits.getByLabel(/last year/).fill('2020');

  await page.locator('#status').selectOption('ACTIVE');
  await page.getByRole('button', { name: 'Create product' }).click();
  await page.waitForURL(/\/admin\/products\/(?!new)[\w-]+$/, { timeout: 20_000 });
  await expect(page.getByText('All changes saved')).toBeVisible();

  // The shop shows it, with the sale price, the picture and the car it fits.
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  await page.goto(`/product/${slug}`);
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
  await expect(page.getByText('Rs 3,999').first()).toBeVisible();
  await expect(
    page
      .getByRole('region', { name: 'Compatible cars' })
      .getByRole('row', { name: /Toyota Corolla .*2014 to 2020/ }),
  ).toBeVisible();
  const image = page
    .locator('main img[src*="api%2Ffiles%2Fproducts"], main img[src*="res.cloudinary.com"]')
    .first();
  await expect(image).toBeVisible();

  // And a search for its SKU finds it.
  await page.goto(`/search?q=${encodeURIComponent(sku)}`);
  await expect(page.getByRole('link', { name }).first()).toBeVisible();
});

test('the stock list changes stock with a reason', async ({ page }) => {
  test.skip(page.viewportSize()!.width !== 1440, 'Desktop table');
  await signIn(page, '/admin/inventory');
  await page.getByRole('searchbox', { name: 'Search stock' }).fill('rear brake shoe');
  await page.keyboard.press('Enter');
  const editor = page.getByRole('button', { name: /^Change stock of Rear Brake Shoe Set/ }).first();
  await editor.click();
  const count = page.getByLabel('In stock now');
  const before = Number(await count.inputValue());
  await count.fill(String(before + 5));
  await page.getByLabel('Why').selectOption('PURCHASE');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText(/^Stock of Rear Brake Shoe Set.* saved\.$/)).toBeVisible();
  await page.goto('/admin/inventory/history');
  await expect(page.getByRole('cell', { name: 'New stock arrived' }).first()).toBeVisible();
});

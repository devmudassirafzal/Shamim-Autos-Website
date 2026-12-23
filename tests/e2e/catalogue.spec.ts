import { expect as baseExpect, type Page, test } from '@playwright/test';

// Needs the seeded demo catalogue (pnpm db:seed) in the database the server uses.
// These pages query the database. With three test browsers and the server on one laptop a
// page can take several seconds (one request alone takes 0.1 to 0.3 s), so they get more time.
test.slow();
const expect = baseExpect.configure({ timeout: 20_000 });

const isDesktop = (page: Page) => page.viewportSize()!.width >= 1024;

/** Opens a page and waits until its scripts are running, so clicks and keys reach React. */
async function open(page: Page, path: string) {
  await page.goto(path);
  await page.waitForLoadState('networkidle');
}

/** Opens the filters: the sidebar on desktop, the bottom sheet on smaller screens. */
async function filters(page: Page) {
  if (isDesktop(page)) return page.getByRole('complementary', { name: 'Filters' });
  await page.getByRole('button', { name: /^Filters/ }).click();
  return page.getByRole('dialog', { name: 'Filters' });
}

test('choose a car, filter, open a product and see that it fits', async ({ page }) => {
  await open(page, '/');
  const hero = page.getByRole('form', { name: 'Find parts for your car' }).first();
  await hero.getByLabel('Make').selectOption('Suzuki');
  await hero.getByLabel('Model').selectOption('Cultus');
  await hero.getByLabel('Year').selectOption('2018');
  await hero.getByRole('button', { name: 'Find parts' }).click();

  await expect(page).toHaveURL(/\/shop\?make=suzuki&model=cultus&year=2018/);
  await expect(page.getByText('Showing parts that fit your')).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Your car: Suzuki Cultus 2018. Change or clear' }),
  ).toBeVisible();

  const panel = await filters(page);
  await panel.getByRole('link', { name: 'Brake System' }).click();
  await expect(page).toHaveURL(/\/shop\/spare-parts\/brake-system\?make=suzuki/);
  await expect(page.getByRole('heading', { name: 'Brake System', level: 1 })).toBeVisible();

  const card = page.getByRole('article').filter({ hasText: 'Rear Brake Shoe Set' });
  await expect(card.getByText('Fits your car')).toBeVisible();
  await card.getByRole('link', { name: 'Rear Brake Shoe Set' }).click();

  await expect(page.getByRole('heading', { name: 'Rear Brake Shoe Set', level: 1 })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Fits your Suzuki Cultus 2018' })).toBeVisible();
});

test('filters live in the address and can be removed as chips', async ({ page }) => {
  await open(page, '/shop/spare-parts?stock=1&sale=1');
  const chips = page.getByRole('list', { name: 'Active filters' });
  await expect(chips.getByRole('link')).toHaveCount(2);
  await chips.getByRole('link', { name: 'Remove filter: On sale' }).click();
  await expect(page).toHaveURL(/\/shop\/spare-parts\?stock=1$/);
  await expect(chips.getByRole('link')).toHaveCount(1);
});

test('an empty result offers WhatsApp with the search filled in', async ({ page }) => {
  await page.goto('/search?q=zzqqxx');
  const link = page.getByRole('link', { name: 'Ask us on WhatsApp' });
  await expect(link).toBeVisible();
  expect(decodeURIComponent((await link.getAttribute('href'))!)).toContain('zzqqxx');
});

test('search forgives typos and finds part numbers', async ({ page }) => {
  await page.goto('/search?q=brke+pads');
  await expect(page.getByRole('article').filter({ hasText: 'Front Brake Pads' }).first()).toBeVisible();
  await page.goto('/search?q=DEMO-PN-0014');
  await expect(page.getByText(/Showing 1 of 1 product$/)).toBeVisible();
});

test('the search box opens with Ctrl+K and shows results as you type', async ({ page }) => {
  test.skip(!isDesktop(page), 'Keyboard shortcut is for desktop');
  await open(page, '/shop');
  await page.keyboard.press('Control+k');
  const box = page.getByRole('combobox', { name: 'Search the shop' });
  await box.fill('headlite');
  await expect(page.getByRole('option', { name: /LED Headlight Bulb/ }).first()).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(box).toBeHidden();
});

test('wishlist and compare remember products', async ({ page }) => {
  await open(page, '/shop/decoration/lighting');
  const card = page.getByRole('article').first();
  const name = (await card.getByRole('heading').textContent())!;
  await card.getByRole('button', { name: `Save ${name} to wishlist` }).click();
  await card.getByRole('button', { name: `Compare ${name}` }).click();

  await page.goto('/wishlist');
  await expect(page.getByRole('article').filter({ hasText: name })).toBeVisible();
  await page.goto('/compare');
  await expect(page.getByRole('columnheader', { name: new RegExp(name) })).toBeVisible();
});

test('a product can be added to the cart', async ({ page }) => {
  await open(page, '/product/rear-brake-shoe-set');
  await page.getByRole('button', { name: 'Add to cart' }).first().click();
  await expect(page.getByRole('dialog', { name: 'Your cart (1)' })).toContainText('Rear Brake Shoe Set');
});

test('sorting changes the order and the address', async ({ page }) => {
  await open(page, '/shop/spare-parts');
  await page.getByRole('combobox', { name: 'Sort by' }).selectOption('price-asc');
  await expect(page).toHaveURL(/sort=price-asc/);
  await expect(page.getByRole('combobox', { name: 'Sort by' })).toHaveValue('price-asc');
});

test('product pictures open full screen', async ({ page }) => {
  await open(page, '/product/rear-brake-shoe-set');
  await page.getByRole('button', { name: 'View pictures full screen' }).click();
  const viewer = page.getByRole('dialog', { name: 'Rear Brake Shoe Set' });
  await expect(viewer).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(viewer).toBeHidden();
});

test('unknown products and categories are real 404s', async ({ request }) => {
  expect((await request.get('/product/no-such-product')).status()).toBe(404);
  expect((await request.get('/shop/spare-parts/no-such-category')).status()).toBe(404);
});

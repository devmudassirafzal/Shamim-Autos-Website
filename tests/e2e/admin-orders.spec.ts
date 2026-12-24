import { readFileSync } from 'node:fs';
import { expect, type Page, test } from '@playwright/test';

// Places a real order and changes it in the admin, so only run it against a test database.

const email = process.env.ADMIN_EMAIL;
const password = process.env.ADMIN_PASSWORD;
const main = (page: Page) => page.locator('#content');
const random = (count: number) => Math.floor(Math.random() * count);
const mobile = () => `03${String(random(10 ** 9)).padStart(9, '0')}`;

test.use({ contextOptions: { reducedMotion: 'reduce' } });
test.describe.configure({ timeout: 180_000 });
test.skip(!email || !password, 'Set ADMIN_EMAIL and ADMIN_PASSWORD to the seeded owner account.');
// One whole journey; the pages it uses are checked at every width elsewhere.
test.skip(({ page }) => ![360, 1440].includes(page.viewportSize()!.width), 'Same journey at every width');

test.beforeEach(async ({ context }) => {
  await context.setExtraHTTPHeaders({ 'x-forwarded-for': `10.88.${random(250)}.${random(250)}` });
});

async function placeBankOrder(page: Page, phone: string) {
  await page.goto('/product/rear-brake-shoe-set');
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: 'Add to cart' }).first().click();
  await expect(page.getByRole('dialog', { name: /Your cart/ })).toContainText('Rear Brake Shoe Set');
  await page.goto('/checkout');
  await page.waitForLoadState('networkidle');
  await page.getByLabel('Full name').fill('Test Buyer');
  await page.getByLabel('Mobile number', { exact: true }).fill(phone);
  await page.locator('#checkout-city').click();
  await page.getByPlaceholder('Type your city').fill('Lahore');
  await page
    .getByRole('option', { name: /^Lahore/ })
    .first()
    .click();
  await page.getByLabel('Full address').fill('House 12, Street 4, Gulberg III');
  await main(page).getByText('Bank transfer', { exact: true }).click();
  await page.getByLabel('Payment screenshot or receipt').setInputFiles({
    name: 'receipt.png',
    mimeType: 'image/png',
    buffer: readFileSync('public/brand/logo-email.png'),
  });
  await page.getByRole('checkbox', { name: /I agree/ }).click();
  await page.getByRole('button', { name: /Place order/ }).click();
  await page.waitForURL(/\/order\/SA-\d{4}-\d{6}\/thanks/);
  return /SA-\d{4}-\d{6}/.exec(page.url())![0];
}

async function track(page: Page, number: string, phone: string) {
  await page.goto('/track');
  await page.getByLabel('Order number').fill(number);
  await page.getByLabel('Mobile number').fill(phone);
  await main(page).getByRole('button', { name: 'Track order' }).click();
  await expect(page.getByRole('heading', { name: number })).toBeVisible();
}

test('staff verify a bank transfer and ship the order, and the customer sees the tracking number', async ({
  browser,
  page,
}) => {
  const phone = mobile();
  const number = await placeBankOrder(page, phone);
  await track(page, number, phone);
  await expect(main(page)).toContainText('We have your screenshot and are checking it');

  // Staff work in their own browser session.
  const staff = await (await browser.newContext({ viewport: page.viewportSize()! })).newPage();
  await staff.goto(`/admin/login?next=${encodeURIComponent('/admin/orders')}`);
  await staff.getByLabel('Email or mobile number').fill(email!);
  await staff.getByLabel('Password').fill(password!);
  await staff.getByRole('button', { name: 'Sign in' }).click();
  await staff.waitForURL((url) => url.pathname === '/admin/orders');

  await staff.goto(`/admin/orders?q=${number}`);
  await staff.getByRole('link', { name: number }).first().click();
  await expect(staff.getByRole('heading', { name: number })).toBeVisible();

  await staff.getByRole('button', { name: 'Verify payment' }).click();
  await expect(staff.getByText('Payment verified. The customer has been told.')).toBeVisible();
  await staff.getByRole('button', { name: 'Confirm order' }).click();
  await expect(staff.getByRole('button', { name: 'Mark as packed' })).toBeVisible();
  await staff.getByRole('button', { name: 'Mark as packed' }).click();
  await staff.getByRole('button', { name: 'Mark as shipped' }).click();

  const tracking = `TCS${random(10 ** 8)}`;
  // The form is checked: a shipment needs its tracking number.
  const ship = staff.locator('form').filter({ has: staff.getByLabel('Tracking number') });
  await ship.getByRole('button', { name: 'Mark as shipped' }).click();
  await expect(ship.getByLabel('Tracking number')).toHaveAttribute('aria-invalid', 'true');
  await ship.getByLabel('Courier').fill('TCS');
  await ship.getByLabel('Tracking number').fill(tracking);
  await ship.getByRole('button', { name: 'Mark as shipped' }).click();
  await expect(staff.getByRole('link', { name: 'Send on WhatsApp' })).toHaveAttribute(
    'href',
    /^https:\/\/wa\.me\/92\d{10}\?text=/,
  );
  await expect(staff.getByRole('button', { name: 'Mark as delivered' })).toBeVisible();
  await staff.context().close();

  await track(page, number, phone);
  await expect(main(page)).toContainText('Shipped');
  await expect(main(page)).toContainText(tracking);
  await expect(main(page)).toContainText('TCS');
});

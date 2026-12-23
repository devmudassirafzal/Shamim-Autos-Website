import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, type Page, test } from '@playwright/test';

// These tests place real orders, so only run them against a test database.

const PRODUCT = '/product/rear-brake-shoe-set';
const main = (page: Page) => page.locator('#content');
const summary = (page: Page) => page.getByRole('region', { name: 'Order summary' });
const only = (...widths: number[]) =>
  test.skip(({ page }) => !widths.includes(page.viewportSize()!.width), 'Same code at every width');

const digits = (length: number) => String(Math.floor(Math.random() * 10 ** length)).padStart(length, '0');
const newMobile = () => `03${digits(9)}`;

// Whole journeys with many pages, so they get more time than a single check.
test.describe.configure({ timeout: 90_000 });

// Every test is a different visitor, so the request limits do not add up.
test.beforeEach(async ({ context }) => {
  const [a, b, c] = [0, 0, 0].map(() => Math.floor(Math.random() * 250));
  await context.setExtraHTTPHeaders({ 'x-forwarded-for': `10.${a}.${b}.${c}` });
});

async function open(page: Page, url: string) {
  await page.goto(url);
  await page.waitForLoadState('networkidle');
}

async function addToCart(page: Page) {
  await open(page, PRODUCT);
  await page.getByRole('button', { name: 'Add to cart' }).first().click();
  const drawer = page.getByRole('dialog', { name: /Your cart/ });
  await expect(drawer).toContainText('Rear Brake Shoe Set');
  return drawer;
}

async function fillCheckout(page: Page, mobile: string, payment: string) {
  await page.getByLabel('Full name').fill('Test Buyer');
  await page.getByLabel('Mobile number', { exact: true }).fill(mobile);
  await page.locator('#checkout-city').click();
  await page.getByPlaceholder('Type your city').fill('Lahore');
  await page
    .getByRole('option', { name: /^Lahore/ })
    .first()
    .click();
  await page.getByLabel('Full address').fill('House 12, Street 4, Gulberg III');
  await main(page).getByText(payment, { exact: true }).click();
  await page.getByRole('checkbox', { name: /I agree/ }).click();
}

async function placeOrder(page: Page): Promise<string> {
  // Twice on purpose: a double tap must not make two orders.
  await page.getByRole('button', { name: /Place order/ }).dblclick();
  await page.waitForURL(/\/order\/SA-\d{4}-\d{6}\/thanks/);
  await expect(page.getByRole('heading', { name: 'Thank you, Test' })).toBeVisible();
  return /SA-\d{4}-\d{6}/.exec(page.url())![0];
}

const screenshot = {
  name: 'receipt.png',
  mimeType: 'image/png',
  buffer: readFileSync('public/brand/logo-email.png'),
};

test('the cart keeps quantities, takes a code and can undo a removal', async ({ page }) => {
  const drawer = await addToCart(page);
  await expect(drawer).toContainText('more for free delivery');
  await drawer
    .getByRole('button', { name: /Increase|more|\+/i })
    .first()
    .click();
  await expect(page.getByRole('dialog', { name: 'Your cart (2)' })).toBeVisible();

  await open(page, '/cart');
  await expect(main(page)).toContainText('Rs 5,700');
  await page.getByLabel('Discount code').fill('SAMPLE10');
  await page.getByRole('button', { name: 'Apply' }).click();
  await expect(main(page)).toContainText('Rs 570');

  await main(page)
    .getByRole('button', { name: /Remove Rear Brake/ })
    .click();
  await expect(main(page)).toContainText('Your cart is empty');
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(main(page)).toContainText('Rear Brake Shoe Set');
});

test('checkout shows every mistake at once', async ({ page }) => {
  await addToCart(page);
  await open(page, '/checkout');
  await page.getByRole('button', { name: /Place order/ }).click();
  for (const message of [
    'Enter your full name.',
    'Enter your mobile number.',
    'Choose your city.',
    /Enter your full address/,
    'Choose how you want to pay.',
    /Please accept the terms/,
  ])
    await expect(main(page).getByText(message)).toBeVisible();
  await expect(page.getByLabel('Full name')).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBe(0);
});

test('a guest orders with Cash on Delivery and tracks it', async ({ page }) => {
  const mobile = newMobile();
  await addToCart(page);
  await open(page, '/checkout');
  await fillCheckout(page, mobile, 'Cash on Delivery');
  const show = page.getByRole('button', { name: /Show your order/ });
  if (await show.isVisible()) await show.click();
  await expect(summary(page)).toContainText('Cash on Delivery fee');
  const number = await placeOrder(page);
  await expect(page.getByRole('heading', { name: 'What happens next' })).toBeVisible();

  await open(page, '/track');
  await page.getByLabel('Order number').fill(number.toLowerCase());
  await page.getByLabel('Mobile number').fill(newMobile());
  await main(page).getByRole('button', { name: 'Track order' }).click();
  await expect(main(page).getByRole('alert')).toContainText('We found no order');
  await page.getByLabel('Mobile number').fill(mobile);
  await main(page).getByRole('button', { name: 'Track order' }).click();
  await expect(page.getByRole('heading', { name: number })).toBeVisible();
  // Anyone can guess an order number, so the address is not shown here.
  await expect(main(page)).not.toContainText('Gulberg');
});

test.describe('payments by transfer', () => {
  only(360, 1440);

  test('a guest pays with JazzCash and sends the screenshot at checkout', async ({ page }) => {
    await addToCart(page);
    await open(page, '/checkout');
    await fillCheckout(page, newMobile(), 'JazzCash');
    await expect(page.getByRole('button', { name: 'Copy Account title' })).toBeVisible();
    await page.getByLabel('Payment screenshot or receipt').setInputFiles(screenshot);
    await page.getByLabel('Transaction ID').fill('TX123456');
    const number = await placeOrder(page);
    await expect(main(page)).toContainText('We have your order.');
    await page.getByRole('link', { name: 'Track order' }).click();
    await expect(page.getByRole('heading', { name: number })).toBeVisible();
    await expect(main(page)).toContainText('We have your screenshot and are checking it');

    const invoice = await page.request.get(
      (await page.getByRole('link', { name: 'Invoice' }).getAttribute('href'))!,
    );
    expect(invoice.headers()['content-type']).toBe('application/pdf');
    expect((await page.request.get(`/order/${number}?key=wrong`)).status()).toBe(404);
    expect((await page.request.get(`/order/${number}/invoice`)).status()).toBe(404);
  });

  test('a guest orders by bank transfer and sends the receipt later', async ({ page }) => {
    await addToCart(page);
    await open(page, '/checkout');
    await fillCheckout(page, newMobile(), 'Bank transfer');
    await expect(page.getByRole('button', { name: 'Copy IBAN' })).toBeVisible();
    await placeOrder(page);
    await expect(main(page)).toContainText('One step is left');
    await page.getByRole('button', { name: 'Send screenshot' }).click();
    await expect(main(page).getByRole('alert')).toContainText('Choose a screenshot');
    await page.getByLabel('Payment screenshot or receipt').setInputFiles({
      name: 'fake.png',
      mimeType: 'image/png',
      buffer: Buffer.from('not a picture'),
    });
    await page.getByRole('button', { name: 'Send screenshot' }).click();
    await expect(main(page).getByRole('alert')).toContainText('Use a JPG, PNG or WebP');
    await page.getByLabel('Payment screenshot or receipt').setInputFiles(screenshot);
    await page.getByRole('button', { name: 'Send screenshot' }).click();
    await expect(main(page)).toContainText('We have your order.');
  });
});

test.describe('account', () => {
  only(360, 1440);

  test('keeps the cart and orders of a customer', async ({ page }) => {
    test.setTimeout(180_000);
    const mobile = newMobile();
    const password = `test-${digits(10)}`;
    const email = `buyer-${digits(10)}@example.com`;
    await addToCart(page);
    await open(page, '/account');
    await expect(page).toHaveURL(/\/sign-in\?next=%2Faccount$/);
    await page.getByRole('link', { name: 'Create an account' }).click();
    await page.getByLabel('Full name').fill('Test Buyer');
    await page.getByLabel('Mobile number').fill(mobile);
    await page.getByLabel('Email (optional)').fill(email);
    await page.getByLabel('Password').fill(password);
    await page.getByRole('button', { name: 'Create account' }).click();
    // Passwords are slow to hash on purpose.
    await expect(page.getByRole('heading', { name: 'Hello, Test' })).toBeVisible({ timeout: 30_000 });
    await page.waitForLoadState('networkidle');

    // Signing out empties this device; signing in brings the cart back.
    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page).toHaveURL(/\/$/);
    await open(page, '/cart');
    await expect(main(page)).toContainText('Your cart is empty');

    // Forgotten password, when emails are saved as files.
    const mails = process.env.LOCAL_FILES_DIR && path.join(process.env.LOCAL_FILES_DIR, 'emails');
    let login = password;
    if (mails) {
      await open(page, '/forgot-password');
      await page.getByLabel('Email or mobile number').fill(email);
      await page.getByRole('button', { name: 'Send me a link' }).click();
      await expect(main(page).getByRole('status')).toContainText('on its way');
      let link = '';
      await expect(() => {
        const file = readdirSync(mails)
          .filter((name) => name.includes('reset') && name.endsWith('.txt'))
          .map((name) => readFileSync(path.join(mails, name), 'utf8'))
          .find((text) => text.includes(email));
        link = /\/reset-password\?token=[\w-]+/.exec(file ?? '')![0];
      }).toPass({ timeout: 10_000 });
      login = `new-${digits(10)}`;
      await open(page, link);
      await page.getByLabel('New password', { exact: true }).fill(login);
      await page.getByLabel('New password again').fill(login);
      await page.getByRole('button', { name: 'Save new password' }).click();
      await expect(main(page)).toContainText('Your new password is saved');
      await open(page, link);
      await page.getByLabel('New password', { exact: true }).fill(login);
      await page.getByLabel('New password again').fill(login);
      await page.getByRole('button', { name: 'Save new password' }).click();
      await expect(main(page).getByRole('alert')).toContainText('expired or was already used');
    }

    await open(page, '/sign-in?next=/cart');
    await page.getByLabel('Mobile number or email').fill(email);
    await page.getByLabel('Password').fill(login);
    await main(page).getByRole('button', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(/\/cart$/, { timeout: 30_000 });
    await expect(main(page)).toContainText('Rear Brake Shoe Set');

    await open(page, '/checkout');
    await expect(page.getByLabel('Mobile number', { exact: true })).toHaveValue(mobile);
    await fillCheckout(page, mobile, 'Cash on Delivery');
    await page.getByRole('checkbox', { name: 'Save this address to my account' }).click();
    const number = await placeOrder(page);

    await open(page, '/account/orders');
    await page.getByRole('link', { name: new RegExp(number) }).click();
    await expect(page.getByRole('heading', { name: 'Progress' })).toBeVisible();
    await page.waitForLoadState('networkidle');
    await page.getByRole('button', { name: 'Reorder' }).click();
    await expect(page.getByRole('dialog', { name: 'Your cart (1)' })).toBeVisible();
    await open(page, '/account/addresses');
    await expect(main(page)).toContainText('Gulberg III');
  });
});

test('the sign-in page never sends people to another site', async ({ page }) => {
  await page.goto('/sign-in?next=//evil.example');
  await expect(page.getByRole('link', { name: 'Create an account' })).toHaveAttribute(
    'href',
    '/sign-up?next=%2Faccount',
  );
});

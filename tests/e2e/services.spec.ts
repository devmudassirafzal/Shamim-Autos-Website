import AxeBuilder from '@axe-core/playwright';
import { expect, type Locator, type Page, test } from '@playwright/test';

// These tests make real bookings and quote requests, so only run them against a test database.

const only = (page: Page, ...widths: number[]) =>
  test.skip(!widths.includes(page.viewportSize()!.width), 'Same code at every width');
const digits = (length: number) => String(Math.floor(Math.random() * 10 ** length)).padStart(length, '0');
const newMobile = () => `03${digits(9)}`;
const random = (count: number) => Math.floor(Math.random() * count);

test.use({ contextOptions: { reducedMotion: 'reduce' } });
test.describe.configure({ timeout: 90_000 });

// Every test is a different visitor, so the request limits do not add up.
test.beforeEach(async ({ context }) => {
  await context.setExtraHTTPHeaders({ 'x-forwarded-for': `10.88.${random(250)}.${random(250)}` });
});

async function open(page: Page, url: string) {
  await page.goto(url);
  await page.waitForLoadState('networkidle');
}

/** Picks a free time at random, so tests running side by side rarely want the same one. */
async function pickSlot(form: Locator, firstDay = 0) {
  const days = form.locator('[aria-label="Date"] button:not([disabled])');
  await expect(days.first()).toBeVisible();
  const count = await days.count();
  await days.nth(Math.min(count - 1, firstDay + random(Math.max(1, Math.min(8, count - firstDay))))).click();
  const times = form.locator('[aria-label^="Time on"] button:not([disabled])');
  await times.nth(random(await times.count())).click();
}

async function accessible(page: Page, name: string) {
  await page.waitForLoadState('networkidle');
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow, `${name}: sideways scroll`).toBe(0);
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'best-practice'])
    .analyze();
  expect
    .soft(
      violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.target).join(' | ')}`),
      name,
    )
    .toEqual([]);
}

for (const theme of ['dark', 'light'])
  test(`the service pages are accessible in ${theme}`, async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
    page.on('pageerror', (error) => errors.push(error.message));
    await page.addInitScript((value) => localStorage.setItem('sa-theme', value), theme);

    for (const path of ['/services', '/services/oil-change', '/services/turning', '/services/decoration']) {
      await open(page, path);
      await expect(page.locator('h1')).toHaveCount(1);
      // The free times load after the page.
      if (path !== '/services' && path !== '/services/turning')
        await expect(page.locator('[aria-label="Date"]').first()).toBeVisible();
      await accessible(page, path);
    }

    await page.getByRole('button', { name: 'Book installation' }).last().click();
    await expect(page.getByText('Choose a date and time.')).toBeVisible();
    await accessible(page, 'booking form with mistakes');
    expect(errors).toEqual([]);
  });

test('the Oil Finder recommends oil, fills the cart and books an oil change', async ({ page, request }) => {
  only(page, 360, 1440);
  await open(page, '/services/oil-change');
  const finder = page.getByRole('form', { name: 'Find the right oil for your car' });
  await finder.getByLabel('Make').selectOption('Toyota');
  await finder.getByLabel('Model').selectOption('Corolla');
  await finder.getByLabel('Year').selectOption('2019');
  await finder.getByRole('button', { name: 'Find my oil' }).click();

  const answer = page
    .locator('[aria-live="polite"]')
    .filter({ hasText: 'Recommended for Toyota Corolla 2019' });
  await expect(answer).toContainText('5W-30');
  await expect(answer).toContainText('4.2 L');
  await expect(answer).toContainText('Oil filter');

  await answer.getByRole('button', { name: 'Add to cart' }).click();
  const drawer = page.getByRole('dialog');
  await expect(drawer).toContainText('Fully Synthetic Engine Oil 5W-30');
  await expect(drawer).toContainText('Oil Filter for Toyota');
  await page.keyboard.press('Escape');
  await expect(drawer).toBeHidden();

  await answer.getByRole('button', { name: 'Book oil change' }).click();
  const form = page.getByRole('form', { name: 'Book an oil change' });
  await expect(form.getByLabel('Your car')).toHaveValue('Toyota Corolla 2019');
  await expect(form.getByRole('radio', { name: /Standard/ })).toBeChecked();
  await form.getByLabel('Your name').fill('Oil Tester');
  await form.getByLabel('Mobile number').fill(newMobile());
  await form.getByRole('checkbox', { name: /Oil filter/ }).click();
  await pickSlot(form);
  await form.getByRole('button', { name: 'Book oil change' }).click();

  await page.waitForURL(/\/bookings\/BK-\d{4}-\d{6}\?key=.+&new=1$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText("You're booked, Oil");
  await expect(page.getByText('Standard package')).toBeVisible();
  await expect(page.getByText('+ Oil filter')).toBeVisible();

  const calendar = await page.getByRole('link', { name: 'Add to calendar' }).getAttribute('href');
  const file = await request.get(calendar!);
  expect(file.headers()['content-type']).toContain('text/calendar');
  expect(await file.text()).toContain('SUMMARY:Oil change\\, Shamim Autos');
  const share = await page.getByRole('link', { name: 'Share on WhatsApp' }).getAttribute('href');
  expect(share).toMatch(/^https:\/\/wa\.me\/\?text=/);
  expect(decodeURIComponent(share!)).not.toContain('key=');

  // Without the private key, the booking stays private.
  await open(page, page.url().replace(/\?.*$/, ''));
  await expect(page.getByRole('heading', { level: 1 })).not.toHaveText(/booked/);
});

test('a guest books an installation, moves it and cancels it', async ({ page }) => {
  only(page, 768, 1440);
  await open(page, `/services/decoration?product=${encodeURIComponent('H4 LED Headlight Kit')}#book`);
  await page.getByRole('button', { name: 'Book LED and ambient light installation' }).click();
  const form = page.getByRole('form', { name: 'Book an installation' });
  await expect(form.getByLabel('What should we fit or do?')).toHaveValue(/.+/);
  await expect(form.getByLabel('Products bought or to buy (optional)')).toHaveValue('H4 LED Headlight Kit');
  await form.getByLabel('Your name').fill('Deco Tester');
  await form.getByLabel('Mobile number').fill(newMobile());
  await form.getByLabel('Your car').fill('Honda Civic 2021');
  // Two days ahead or more, so the booking can still be changed online.
  await pickSlot(form, 2);
  await form.getByRole('button', { name: 'Book installation' }).click();
  await page.waitForURL(/\/bookings\/BK-/);
  const when = page.locator('header').getByText(/ at \d/);
  const first = await when.textContent();

  await page.getByRole('button', { name: 'Choose another time' }).click();
  await pickSlot(page.getByRole('region', { name: 'Need to change it?' }), 2);
  await page.getByRole('button', { name: 'Move to this time' }).click();
  await expect(page.getByText('Your booking has its new time')).toBeVisible();
  await expect(page).not.toHaveURL(/new=1/);
  await expect(when).not.toHaveText(first!);

  await page.getByRole('button', { name: 'Cancel booking' }).click();
  await page.getByRole('button', { name: 'Yes, cancel it' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Booking cancelled');
  await expect(page.getByRole('link', { name: 'Add to calendar' })).toHaveCount(0);
});

test('a quote request takes photos', async ({ page }) => {
  only(page, 360, 1024);
  await open(page, '/services/turning');
  const form = page.getByRole('form', { name: 'Request a quote' });
  await form.getByRole('button', { name: 'Request a quote' }).click();
  await expect(form.getByText('Tell us a little more about the job')).toBeVisible();

  await form.getByLabel('Your name').fill('Quote Tester');
  await form.getByLabel('Mobile number').fill(newMobile());
  await form
    .getByLabel('What do you need?')
    .fill('Two brass bushes for the front lower arm, the old ones are worn.');
  await form.getByLabel('Measurements (optional)').fill('ID 12 mm, OD 22 mm, length 30 mm');
  const pictures = await Promise.all(
    ['bush-before', 'drum-before'].map(async (name) => ({
      name: `${name}.webp`,
      mimeType: 'image/webp',
      buffer: Buffer.from(await (await page.request.get(`/placeholders/services/${name}.webp`)).body()),
    })),
  );
  await form.locator('input[type=file]').setInputFiles(pictures);
  await expect(form.getByRole('list', { name: 'Chosen photos' }).getByRole('listitem')).toHaveCount(2);
  await form.getByRole('button', { name: 'Remove photo 2' }).click();
  await expect(form.getByRole('list', { name: 'Chosen photos' }).getByRole('listitem')).toHaveCount(1);
  await form.getByRole('button', { name: 'Request a quote' }).click();

  const thanks = page.getByRole('status').filter({ hasText: 'We have your request' });
  await expect(thanks).toContainText(/QT-\d{4}-\d{6}/);
  await expect(thanks).toBeInViewport();
});

test('the reminder job needs its secret', async ({ page, request }) => {
  only(page, 1440);
  expect((await request.get('/api/cron/hourly')).status()).toBe(401);
  const wrong = await request.get('/api/cron/hourly', {
    headers: { Authorization: 'Bearer wrong' },
  });
  expect(wrong.status()).toBe(401);
});

test('a customer sees, moves and cancels a booking from the account', async ({ page }) => {
  only(page, 1440);
  test.setTimeout(180_000);
  const mobile = newMobile();
  await open(page, '/sign-up');
  await page.getByLabel('Full name').fill('Account Booker');
  await page.getByLabel('Mobile number').fill(mobile);
  await page.getByLabel('Password').fill(`test-${digits(10)}`);
  await page.getByRole('button', { name: 'Create account' }).click();
  // Passwords are slow to hash on purpose.
  await expect(page.getByRole('heading', { name: 'Hello, Account' })).toBeVisible({ timeout: 30_000 });

  await open(page, '/services/oil-change#book');
  const form = page.getByRole('form', { name: 'Book an oil change' });
  await expect(form.getByLabel('Your name')).toHaveValue('Account Booker');
  await expect(form.getByLabel('Mobile number')).toHaveValue(mobile);
  await form.getByLabel('Your car').fill('Suzuki Alto 2022');
  await pickSlot(form, 2);
  await form.getByRole('button', { name: 'Book oil change' }).click();
  await page.waitForURL(/\/bookings\/(BK-\d{4}-\d{6})/);
  const reference = /BK-\d{4}-\d{6}/.exec(page.url())![0];

  await open(page, '/account/bookings');
  await page.getByRole('link', { name: new RegExp(reference) }).click();
  await expect(page).toHaveURL(new RegExp(`/bookings/${reference}$`));
  await page.getByRole('button', { name: 'Choose another time' }).click();
  await pickSlot(page.getByRole('region', { name: 'Need to change it?' }), 2);
  await page.getByRole('button', { name: 'Move to this time' }).click();
  await expect(page.getByText('Your booking has its new time')).toBeVisible();
  await page.getByRole('button', { name: 'Cancel booking' }).click();
  await page.getByRole('button', { name: 'Yes, cancel it' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Booking cancelled');

  await open(page, '/account/bookings');
  await expect(page.getByRole('link', { name: new RegExp(reference) })).toContainText('Cancelled');
});

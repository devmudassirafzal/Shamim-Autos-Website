import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

// Skips entry animations so checks see the finished page.
test.use({ contextOptions: { reducedMotion: 'reduce' } });
test.describe.configure({ timeout: 90_000 });

async function check(page: Page, name: string) {
  await page.waitForLoadState('networkidle');
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow, `${name}: sideways scroll`).toBe(0);
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'best-practice'])
    .analyze();
  const problems = violations.map(
    ({ id, nodes }) => `${id}: ${nodes.map((node) => node.target).join(' | ')}`,
  );
  expect.soft(problems, name).toEqual([]);
}

for (const theme of ['dark', 'light'])
  test(`the buying pages are accessible in ${theme}`, async ({ page, context }) => {
    await context.setExtraHTTPHeaders({ 'x-forwarded-for': `10.77.${Math.floor(Math.random() * 250)}.1` });
    const errors: string[] = [];
    page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
    page.on('pageerror', (error) => errors.push(error.message));
    await page.addInitScript((value) => localStorage.setItem('sa-theme', value), theme);

    await page.goto('/product/rear-brake-shoe-set');
    await page.waitForLoadState('networkidle');
    await page.getByRole('button', { name: 'Add to cart' }).first().click();
    await expect(page.getByRole('dialog')).toContainText('Rear Brake Shoe Set');
    await check(page, 'cart drawer');

    for (const path of ['/cart', '/track', '/sign-in', '/sign-up', '/forgot-password']) {
      await page.goto(path);
      await expect(page.locator('h1')).toHaveCount(1);
      await check(page, path);
    }

    await page.goto('/checkout');
    await page.getByRole('button', { name: /Place order/ }).click();
    await expect(page.getByText('Choose your city.')).toBeVisible();
    await check(page, 'checkout with mistakes');
    await page.getByLabel('Full name').fill('Test Buyer');
    await page.getByLabel('Mobile number', { exact: true }).fill(`03${String(Date.now()).slice(-9)}`);
    await page.locator('#content').getByText('Store pickup', { exact: true }).click();
    await page.locator('#content').getByText('Bank transfer', { exact: true }).click();
    await page.getByRole('checkbox', { name: /I agree/ }).click();
    await expect(page.getByRole('button', { name: 'Copy IBAN' })).toBeVisible();
    await check(page, 'checkout with bank transfer');

    await page.getByRole('button', { name: /Place order/ }).click();
    await page.waitForURL(/\/thanks/);
    await check(page, 'success page');
    await page.getByRole('link', { name: 'Track order' }).click();
    await expect(page.getByRole('heading', { name: 'Progress' })).toBeVisible();
    await check(page, 'order page');
    expect(errors).toEqual([]);
  });

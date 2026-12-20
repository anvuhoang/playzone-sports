import { expect, Page, test } from '@playwright/test';
import { signIn } from './helpers';

/** The counter's search box finds a booking by its code or the customer's name. */
async function find(page: Page, text: string) {
  await page.getByRole('textbox', { name: 'Booking code, name or phone' }).fill(text);
  await page.getByRole('button', { name: 'Search' }).click();
  return page.getByRole('row').filter({ hasText: text });
}

test.beforeEach(async ({ page }) => {
  await signIn(page, 'staff@playzone.vn');
  await expect(page).toHaveURL('/pos');
});

test('staff take a counter booking', async ({ page }) => {
  // Tomorrow: today's hours may all have started by the time the tests run.
  const tomorrow = new Date(Date.now() + 31 * 3_600_000).toISOString().slice(0, 10);
  await page.getByLabel('Date').fill(tomorrow);
  await page.getByLabel('Customer name').fill('Counter Guest');
  await page.getByLabel('Phone number').fill('0987654321');
  await page.getByRole('button', { name: 'Book and collect' }).click();
  await expect(page.getByLabel('Customer name')).toHaveValue('');

  await expect(await find(page, 'Counter Guest')).toContainText('Confirmed');
});

test('staff check a customer in', async ({ page }) => {
  const row = await find(page, 'PZ-DEMO-ARRIVING');
  await row.getByRole('button', { name: 'Check in' }).click();
  await expect(row).toContainText('Playing');
});

test('staff add a service and check the customer out', async ({ page }) => {
  const row = await find(page, 'PZ-DEMO-PLAYING');

  await row.getByRole('button', { name: 'Add services' }).click();
  const services = page.getByRole('dialog');
  await services.getByRole('button', { name: '+ Mineral Water (500ml)' }).click();
  await expect(services.getByRole('button', { name: '- Mineral Water (500ml)' })).toBeEnabled();
  await services.getByRole('button', { name: 'Done' }).click();

  await row.getByRole('button', { name: 'Check out' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Collect and issue invoice' }).click();
  await expect(row).toContainText('Finished');
});

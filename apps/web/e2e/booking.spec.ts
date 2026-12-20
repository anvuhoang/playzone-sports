import { expect, test } from '@playwright/test';
import { registerByApi, signIn } from './helpers';

test('a member books a court, pays the deposit and cancels', async ({ page, request }) => {
  const member = await registerByApi(request);
  await signIn(page, member.email);
  await expect(page).toHaveURL('/book');

  // The last day on offer: far enough ahead to cancel without losing the deposit.
  await page.getByRole('group', { name: 'Date' }).getByRole('button').last().click();
  await page
    .getByRole('button', { name: /: Available$/, disabled: false })
    .first()
    .click();
  await page.getByRole('button', { name: 'Review booking' }).click();

  await expect(page).toHaveURL(/\/book\/checkout\//);
  await expect(page.getByRole('timer')).toBeVisible();
  await page.getByRole('button', { name: 'I have transferred' }).click();
  await expect(page.getByText('Booking confirmed')).toBeVisible();
  const code = await page.getByRole('heading', { level: 1 }).innerText();
  expect(code).toMatch(/^PZ-/);

  await page.goto('/bookings');
  await expect(page.getByText(code).first()).toBeVisible();
  await page.getByRole('button', { name: 'Cancel', exact: true }).first().click();
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel booking' }).click();

  await expect(page.getByText('You have no booking here.')).toBeVisible();
});

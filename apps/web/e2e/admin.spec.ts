import { expect, test } from '@playwright/test';
import { signIn } from './helpers';

test('the admin opens the reports and the management pages', async ({ page }) => {
  const failures: string[] = [];
  page.on('response', (response) => {
    if (response.url().includes('/api/v1/') && !response.ok()) failures.push(response.url());
  });

  await signIn(page, 'admin@playzone.vn');
  await expect(page).toHaveURL('/dashboard');
  await expect(page.getByRole('heading', { name: 'Revenue and utilisation' })).toBeVisible();
  await expect(page.getByText('Net revenue').first()).toBeVisible();

  for (const path of ['/facilities', '/pricing', '/staff', '/loyalty', '/manage/tournaments']) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.waitForLoadState('networkidle');
  }
  expect(failures).toEqual([]);
});

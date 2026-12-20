import { expect, test } from '@playwright/test';
import { newMember, PASSWORD, registerByApi, signIn } from './helpers';

test('a visitor registers, signs in and signs out', async ({ page }) => {
  const member = newMember();

  await page.goto('/register');
  await page.getByLabel('Full Name').fill(member.fullName);
  await page.getByLabel('Email').fill(member.email.toUpperCase());
  await page.getByLabel('Phone Number').fill(member.phone);
  await page.getByLabel('Password', { exact: true }).fill(member.password);
  await page.getByLabel('Confirm Password').fill(member.password);
  await page.getByRole('button', { name: 'Register' }).click();
  await expect(page.getByText('Account created. You can sign in now.')).toBeVisible();

  await signIn(page, member.email);
  await expect(page).toHaveURL('/book');

  await page.goto('/bookings');
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL('/');
  await page.goto('/bookings');
  await expect(page).toHaveURL('/login');
});

test('wrong passwords and incomplete forms are refused', async ({ page, request }) => {
  const member = await registerByApi(request);

  await signIn(page, member.email, 'Wrong@2026');
  await expect(page.getByText('Invalid credentials')).toBeVisible();
  await expect(page).toHaveURL('/login');

  await page.goto('/register');
  await page.getByRole('button', { name: 'Register' }).click();
  await expect(page.getByLabel('Email')).toHaveAttribute('aria-invalid', 'true');
});

test('changing the password keeps this device signed in', async ({ page, request }) => {
  const member = await registerByApi(request);
  const next = 'Changed@2026';
  await signIn(page, member.email);
  await expect(page).toHaveURL('/book');

  await page.goto('/profile');
  await page.getByLabel('Current Password').fill(PASSWORD);
  await page.getByLabel('New Password', { exact: true }).fill(next);
  await page.getByLabel('Confirm New Password').fill(next);
  await page.getByRole('button', { name: 'Change Password' }).click();
  await expect(page.getByText('Password changed.')).toBeVisible();

  // The old token was revoked; the page must be using the new one.
  await page.reload();
  await expect(page.getByLabel('Full Name')).toHaveValue(member.fullName);

  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL('/');
  await signIn(page, member.email, next);
  await expect(page).toHaveURL('/book');
});

test('pages of other roles are closed', async ({ page, request }) => {
  await page.goto('/dashboard');
  await expect(page).toHaveURL('/login');

  const member = await registerByApi(request);
  await signIn(page, member.email);
  await expect(page).toHaveURL('/book');

  for (const path of ['/pos', '/dashboard', '/staff']) {
    await page.goto(path);
    await expect(page.getByText('Your account does not have access to this page.')).toBeVisible();
  }
});

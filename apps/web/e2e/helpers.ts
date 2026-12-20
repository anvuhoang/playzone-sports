import { APIRequestContext, expect, Page } from '@playwright/test';

export const PASSWORD = 'PlayZone@2026';
const API_URL = 'http://localhost:4100/api/v1';

let counter = 0;

export function newMember() {
  const stamp = `${Date.now()}${counter++}`;
  return {
    fullName: 'E2E Member',
    email: `e2e-${stamp}@playzone.vn`,
    phone: `09${stamp.slice(-8)}`,
    password: PASSWORD,
  };
}

/** Creates an account straight through the API, for tests that are not about registering. */
export async function registerByApi(request: APIRequestContext) {
  const member = newMember();
  const response = await request.post(`${API_URL}/auth/register`, {
    data: { ...member, confirmPassword: member.password },
  });
  expect(response.ok(), await response.text()).toBe(true);
  return member;
}

export async function signIn(page: Page, identifier: string, password = PASSWORD) {
  await page.goto('/login');
  await page.getByLabel('Email or Phone').fill(identifier);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign In', exact: true }).click();
}

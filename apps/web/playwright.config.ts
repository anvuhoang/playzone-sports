import { defineConfig, devices } from '@playwright/test';

/** Ports of their own, so that the tests never talk to a running development server. */
const API_PORT = 4100;
const WEB_PORT = 3100;
const WEB_URL = `http://localhost:${WEB_PORT}`;
const API_URL = `http://localhost:${API_PORT}/api/v1`;

export default defineConfig({
  testDir: './e2e',
  // The flows share one database, so they run one after another.
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: WEB_URL,
    trace: 'retain-on-failure',
    // The specs find things by their English texts.
    storageState: {
      cookies: [
        {
          name: 'playzone_locale',
          value: 'en',
          domain: 'localhost',
          path: '/',
          expires: -1,
          httpOnly: false,
          secure: false,
          sameSite: 'Lax',
        },
      ],
      origins: [],
    },
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  // Started in this order: the web build needs the shared package that the first one builds.
  webServer: [
    {
      command: 'node e2e/serve-api.mjs',
      url: `${API_URL}/health`,
      env: { API_PORT: String(API_PORT), CORS_ORIGIN: WEB_URL, WEB_URL },
      timeout: 300_000,
    },
    {
      command: `pnpm exec next build && pnpm exec next start --port ${WEB_PORT}`,
      url: WEB_URL,
      env: { NEXT_PUBLIC_API_URL: API_URL, NEXT_DIST_DIR: '.next-e2e' },
      timeout: 300_000,
    },
  ],
});

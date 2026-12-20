import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  // The browser flows in e2e/ belong to Playwright.
  test: { environment: 'jsdom', include: ['src/**/*.test.ts'] },
});

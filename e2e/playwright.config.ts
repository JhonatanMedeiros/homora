import { defineConfig, devices } from '@playwright/test';

// Each test starts its own Homora container, so tests do not share state and can run in parallel.
// Retries stay off: a test that passes only on the second attempt has a cause worth finding.
export default defineConfig({
  testDir: './tests',
  globalSetup: './support/global-setup.ts',
  outputDir: './test-results',
  forbidOnly: !!process.env.CI,
  fullyParallel: true,
  workers: Number(process.env.HOMORA_E2E_WORKERS) || 2,
  globalTimeout: 10 * 60_000,
  reporter: process.env.CI
    ? [['list'], ['html', { open: 'never', outputFolder: './playwright-report' }]]
    : [['list']],
  use: {
    // The language comes from the browser, so it is pinned for stable text.
    locale: 'en-US',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});

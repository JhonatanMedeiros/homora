import { defineConfig, devices } from '@playwright/test';

/**
 * Playwright configuration for Homora Playground static-artifact E2E tests.
 * Runs directly against the built static files (`apps/frontend/dist-playground`) with zero
 * Homora backend, zero database, and zero Docker dependency.
 */
export default defineConfig({
  testDir: './playground',
  outputDir: './test-results-playground',
  forbidOnly: !!process.env.CI,
  fullyParallel: false,
  workers: 1,
  timeout: 90_000,
  reporter: process.env.CI
    ? [['list'], ['html', { open: 'never', outputFolder: './playwright-report-playground' }]]
    : [['list']],
  use: {
    locale: 'en-US',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});

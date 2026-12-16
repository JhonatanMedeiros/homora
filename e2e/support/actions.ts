import type { Page } from '@playwright/test';
import { expect } from './fixtures.js';

// Synthetic: these exist only inside throwaway containers.
export const account = {
  name: 'E2E Admin',
  email: 'admin@homora.test',
  password: 'e2e-password-123',
};

const mainNavigation = (page: Page) => page.getByRole('navigation', { name: 'Main navigation' });

/** Creates the administrator account, which also signs in. */
export async function createAccount(page: Page) {
  await page.goto('/');
  await page.getByLabel('Name', { exact: true }).fill(account.name);
  await page.getByLabel('Email').fill(account.email);
  await page.getByLabel('Password', { exact: true }).fill(account.password);
  await page.getByLabel('Confirm password').fill(account.password);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(mainNavigation(page)).toBeVisible();
}

export async function signOut(page: Page) {
  await page.getByRole('button', { name: /^Account menu/u }).click();
  await page.getByRole('menuitem', { name: /sign out/iu }).click();
  await expect(page.getByRole('heading', { name: 'Welcome back.' })).toBeVisible();
}

export async function signIn(page: Page) {
  await page.getByLabel('Email').fill(account.email);
  await page.getByLabel('Password', { exact: true }).fill(account.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(mainNavigation(page)).toBeVisible();
}

type NewService = {
  name: string;
  url: string;
  category: string;
  /** Seconds between checks (30 is the minimum). */
  interval?: number;
  /** Needed for a destination on a private network, such as another container. */
  allowPrivate?: boolean;
  /** The name of an icon in the local library. */
  icon?: string;
};

export async function addService(page: Page, service: NewService) {
  await page.getByRole('button', { name: 'New service' }).click();
  const dialog = page.getByRole('dialog', { name: 'New service' });
  await dialog.getByRole('textbox', { name: 'Name', exact: true }).fill(service.name);
  await dialog.getByRole('textbox', { name: 'URL', exact: true }).fill(service.url);
  await dialog.getByRole('combobox', { name: 'Category' }).fill(service.category);
  await page.keyboard.press('Tab');
  if (service.icon) {
    await dialog.getByRole('button', { name: 'Choose icon' }).click();
    await page
      .getByRole('group', { name: 'Your icons' })
      .getByRole('option', { name: service.icon })
      .click();
  }
  if (service.interval) {
    await dialog.getByRole('tab', { name: /^Monitoring/u }).click();
    await dialog.getByLabel('Check every (seconds)').fill(String(service.interval));
  }
  if (service.allowPrivate) {
    await dialog.getByRole('tab', { name: /^Access/u }).click();
    await dialog.getByRole('checkbox', { name: /private network/iu }).click();
  }
  await dialog.getByRole('button', { name: 'Save service' }).click();
  await expect(dialog).toBeHidden();
}

/** The service as a link inside its group, on the Services page. */
export function serviceInGroup(page: Page, group: string, service: string) {
  return page
    .getByRole('region', { name: new RegExp(`^${group}\\b`, 'u') })
    .getByRole('link', { name: new RegExp(`^${service}\\b`, 'u') });
}

/**
 * Waits for the status filter to count a service. The page refreshes statuses once a minute, so
 * the page is reloaded to ask for the monitor's latest result.
 */
export async function expectStatusCount(page: Page, status: string, count: number) {
  await expect(async () => {
    await page.reload();
    await expect(page.getByRole('button', { name: `${status} ${count}` })).toBeVisible({
      timeout: 2_000,
    });
  }).toPass({ intervals: [3_000], timeout: 60_000 });
}

import { test as base, expect } from '@playwright/test';
import { startInstance, type Instance } from './docker.js';

export const test = base.extend<{
  homora: Instance;
  /** Starts another empty instance; all of them are removed when the test ends. */
  extraInstance: () => Promise<Instance>;
}>({
  homora: async ({}, use, testInfo) => {
    const instance = await startInstance();
    try {
      await use(instance);
      if (testInfo.status !== testInfo.expectedStatus) {
        await testInfo.attach('homora.log', {
          body: await instance.logs(),
          contentType: 'text/plain',
        });
      }
    } finally {
      await instance.stop();
    }
  },
  extraInstance: async ({}, use) => {
    const started: Instance[] = [];
    try {
      await use(async () => {
        const instance = await startInstance();
        started.push(instance);
        return instance;
      });
    } finally {
      await Promise.all(started.map((instance) => instance.stop()));
    }
  },
  baseURL: async ({ homora }, use) => {
    await use(homora.url);
  },
});

export { expect };

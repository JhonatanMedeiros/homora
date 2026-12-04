import { test as base, expect } from '@playwright/test';
import { startInstance, type Instance } from './docker.js';

export const test = base.extend<{
  homora: Instance;
  monitoringTarget: boolean;
  /** Starts another empty instance; all of them are removed when the test ends. */
  extraInstance: () => Promise<Instance>;
}>({
  monitoringTarget: [false, { option: true }],
  homora: async ({ monitoringTarget }, use, testInfo) => {
    const instance = await startInstance(monitoringTarget);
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
    const started: Promise<Instance>[] = [];
    try {
      await use(() => {
        const instance = startInstance();
        started.push(instance);
        return instance;
      });
    } finally {
      const instances = await Promise.allSettled(started);
      await Promise.all(
        instances.flatMap((instance) =>
          instance.status === 'fulfilled' ? [instance.value.stop()] : [],
        ),
      );
    }
  },
  baseURL: async ({ homora }, use) => {
    await use(homora.url);
  },
});

export { expect };

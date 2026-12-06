import { describe, expect, it, vi } from 'vitest';
import type { Service } from '@homora/shared';
import { createServiceMonitor } from './monitor.js';

type Probe = NonNullable<Parameters<typeof createServiceMonitor>[1]>;

describe('monitor', () => {
  it('uses the check outcome, keeps the certificate expiry and ignores the check path for connection checks', async () => {
    const services: Service[] = [
      {
        id: 1,
        name: 'A',
        url: 'https://a.test/',
        category: 'x',
        description: '',
        checkType: 'tls',
        checkPath: '/ignored',
      },
      {
        id: 2,
        name: 'B',
        url: 'https://b.test/',
        category: 'x',
        description: '',
        checkType: 'keyword',
        checkMatch: 'ok',
      },
    ];
    const check = vi.fn<Probe>(async (url: string) =>
      url.includes('a.test')
        ? {
            httpStatus: null,
            latencyMs: 5,
            outcome: { status: 'available' as const, reason: 'cert-expiring' as const },
            certExpiresAt: 123,
          }
        : {
            httpStatus: 200,
            latencyMs: 5,
            outcome: { status: 'unavailable' as const, reason: 'content-mismatch' as const },
          },
    );
    const monitor = createServiceMonitor(async () => services, check);
    await monitor.run(true);
    expect(check).toHaveBeenCalledWith('https://a.test/', false, 'tls', null);
    expect(check).toHaveBeenCalledWith('https://b.test/', false, 'keyword', 'ok');
    expect(monitor.snapshot()[1]).toMatchObject({
      status: 'available',
      reason: 'cert-expiring',
      certExpiresAt: 123,
    });
    expect(monitor.snapshot()[2]).toMatchObject({
      status: 'unavailable',
      reason: 'content-mismatch',
      httpStatus: 200,
    });
  });
});

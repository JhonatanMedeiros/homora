import { docker, IMAGE, runLabels } from '../support/docker.js';
import { expect, test } from '@playwright/test';

// Docker normally lets any group open an ICMP socket, which would hide a `ping` without its
// capability. Turning that off reproduces the hosts where only the capability lets `bun` ping.
test('the unprivileged user can ping without the ICMP socket group', async () => {
  const output = await docker(
    'run',
    '--rm',
    ...runLabels(),
    '--network',
    'none',
    '--sysctl',
    'net.ipv4.ping_group_range=1 0',
    IMAGE,
    'ping',
    '-4',
    '-c',
    '1',
    '-W',
    '2',
    '-n',
    '127.0.0.1',
  );
  expect(output).toContain('1 received');
});

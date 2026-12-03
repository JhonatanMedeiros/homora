import { expect, it } from 'vitest';
import { isNodeName, isVmid } from '@homora/integrations';
import { isNodeName as sharedNodeName, isVmid as sharedVmid } from '@homora/shared';

it('preserves the guest identity validators through the integration entry point', () => {
  expect(isNodeName).toBe(sharedNodeName);
  expect(isVmid).toBe(sharedVmid);
  expect(['node-1', '-node', 'node.example'].map((value) => isNodeName(value))).toEqual([
    true,
    false,
    false,
  ]);
  expect([99, 100, 999_999_999, 1_000_000_000, 100.5].map((value) => isVmid(value))).toEqual([
    false,
    true,
    true,
    false,
    false,
  ]);
});

// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import {
  acknowledgeToolResult,
  currentToolDraft,
  discardToolSession,
  isToolDirty,
  replaceToolFields,
  trackObjectUrl,
  trackToolStop,
} from './tool-session';

afterEach(() => discardToolSession());

it('stays clean for an untouched example and after a copy of the current revision', () => {
  expect(isToolDirty()).toBe(false);
  replaceToolFields('cidr', { value: '192.0.2.64/26' });
  expect(isToolDirty()).toBe(true);
  const revision = currentToolDraft()?.revision;
  replaceToolFields('cidr', { value: '192.0.2.64/27' });
  acknowledgeToolResult(revision);
  expect(isToolDirty()).toBe(true);
  acknowledgeToolResult();
  expect(isToolDirty()).toBe(false);
  replaceToolFields('cidr', { value: '192.0.2.64/28' });
  expect(isToolDirty()).toBe(true);
});

it('drops fields, object URLs and workers on discard', () => {
  replaceToolFields('json', { value: 'sentinel-value' });
  const url = URL.createObjectURL(new Blob(['result']));
  trackObjectUrl(url);
  let stopped = false;
  trackToolStop(() => {
    stopped = true;
  });
  const revoke = vi.spyOn(URL, 'revokeObjectURL');
  discardToolSession();
  expect(currentToolDraft()).toBeNull();
  expect(isToolDirty()).toBe(false);
  expect(stopped).toBe(true);
  expect(revoke).toHaveBeenCalledWith(url);
  revoke.mockRestore();
});

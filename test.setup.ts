import { setTimeout as waitForTimer } from 'node:timers/promises';
import { afterAll, afterEach, beforeEach, vi } from 'vitest';
import { registerCatalog, setLocale } from '@/i18n';
import { en } from '@/i18n/en';
import { ptBR } from '@/i18n/pt-br';
import { act, cleanup, configure } from '@testing-library/react';

configure({ asyncUtilTimeout: 4000 });

// The app downloads one language at a time; tests switch between them without waiting.
registerCatalog('en', en);
registerCatalog('pt-BR', ptBR);
// UI tests assert Portuguese strings; the app's default is detected from the browser.
setLocale('pt-BR');
const hasDom = typeof document !== 'undefined';
if (hasDom) (await import('@/test-server-state')).notifyInMicrotasks();
let unexpectedFetches: string[] = [];
beforeEach(() => {
  if (!hasDom) return;
  unexpectedFetches = [];
  vi.stubGlobal('fetch', (input: RequestInfo | URL) => {
    unexpectedFetches.push(String(input));
    return Promise.reject(new Error(`Unexpected fetch: ${String(input)}`));
  });
});
afterEach(async () => {
  // The web's server-state cache is a module singleton: a test must not see what the last one read.
  if (hasDom) {
    const { queryClient } = await import('@/lib/server-state');
    await queryClient.cancelQueries();
    queryClient.clear();
  }
  if (unexpectedFetches.length > 0)
    throw new Error(`Unexpected fetches: ${unexpectedFetches.join(', ')}`);
});
afterAll(async () => {
  vi.useRealTimers();
  if (!hasDom) return;
  cleanup();
  // Radix restores focus in a zero-delay timer after unmount. Give its callback
  // the next timer turn before Bun tears down this file's DOM.
  await act(async () => {
    await waitForTimer(0);
  });
});

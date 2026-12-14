// @vitest-environment happy-dom
import { afterEach, expect, it } from 'vitest';
import { tvKeyAction } from './keys';

afterEach(() => document.body.replaceChildren());

function press(key: string, init: KeyboardEventInit = {}, target: Element = document.body) {
  let action: ReturnType<typeof tvKeyAction> = null;
  const listener = (event: Event) => {
    action = tvKeyAction(event as KeyboardEvent, true);
  };
  window.addEventListener('keydown', listener, { once: true });
  target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, ...init }));
  return action;
}

function mount(html: string) {
  document.body.innerHTML = html;
  return document.body.firstElementChild!;
}

it.each([
  ['ArrowLeft', { type: 'previous' }],
  ['ArrowRight', { type: 'next' }],
  [' ', { type: 'togglePause' }],
  ['MediaPlayPause', { type: 'togglePause' }],
  ['f', { type: 'fullscreen' }],
  ['s', { type: 'settings' }],
  ['?', { type: 'help' }],
  ['3', { type: 'jump', index: 2 }],
  ['Escape', { type: 'escape' }],
])('reads %s', (key, expected) => {
  expect(press(key)).toEqual(expected);
});

it('leaves browser shortcuts, text fields, buttons and dialogs alone', () => {
  expect(press('f', { ctrlKey: true })).toBeNull();
  expect(press('ArrowLeft', { altKey: true })).toBeNull();
  expect(press('s', {}, mount('<input />'))).toBeNull();
  // Space activates the focused button instead of pausing on top of it.
  expect(press(' ', {}, mount('<button type="button">Next</button>'))).toBeNull();
  mount('<div role="dialog"></div>');
  expect(press('Escape')).toBeNull();
});

const readWithoutSingleKeys = (key: string) =>
  tvKeyAction(new KeyboardEvent('keydown', { key }), false);

it('keeps only the keys that type no character when single-key shortcuts are off', () => {
  expect(['f', 's', '?', '2'].map((key) => readWithoutSingleKeys(key))).toEqual([
    null,
    null,
    null,
    null,
  ]);
  expect(readWithoutSingleKeys('ArrowRight')).toEqual({ type: 'next' });
});

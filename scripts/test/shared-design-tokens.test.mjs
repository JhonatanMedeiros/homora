import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const root = new URL('../..', import.meta.url);
const require = createRequire(import.meta.url);

test('web CSS is generated from the shared tokens', () => {
  execFileSync(process.execPath, ['packages/design-tokens/generate.mjs', '--check'], { cwd: root });
});

test('native palettes expose every shared semantic color', () => {
  const source = JSON.parse(
    readFileSync(new URL('../../packages/design-tokens/tokens.json', import.meta.url), 'utf8'),
  );
  const {
    nativeLight,
    nativeDark,
    mobileLight,
    mobileDark,
  } = require('../../packages/design-tokens/index.cjs');
  for (const [theme, colors] of Object.entries({ light: nativeLight, dark: nativeDark })) {
    assert.deepEqual(Object.keys(colors).sort(), Object.keys(source[theme]).sort());
    for (const [name, color] of Object.entries(colors)) {
      assert.match(color, /^#[0-9a-f]{6}$/i, `${theme}.${name} must be usable by React Native`);
    }
  }
  for (const [theme, colors] of Object.entries({ light: mobileLight, dark: mobileDark })) {
    assert.deepEqual(Object.keys(colors).sort(), Object.keys(source.mobile[theme]).sort());
    for (const [name, color] of Object.entries(colors)) {
      assert.match(
        color,
        /^#[0-9a-f]{6}$/i,
        `mobile.${theme}.${name} must be usable by React Native`,
      );
    }
  }
});

test('OKLCH conversion keeps known neutral and saturated colors', () => {
  const { nativeLight, nativeDark } = require('../../packages/design-tokens/index.cjs');
  assert.equal(nativeLight.card, '#ffffff');
  assert.equal(nativeDark.background, '#0e0d0b');
  assert.equal(nativeDark.ok, '#56d089');
});

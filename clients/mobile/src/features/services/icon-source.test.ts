import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { BRAND_ICON_NAMES } from '@homora/icons';
import { iconSource } from './icon-source.ts';

const server = 'https://homora.example.com';
const draw = (icon: string) => iconSource(icon, 'media', server);
const initialOfName = { kind: 'text', text: 'M' };

test('draws bundled icons, emoji and short text', () => {
  assert.deepEqual(draw('brand:jellyfin'), { kind: 'brand', name: 'jellyfin' });
  assert.deepEqual(draw('lucide:hard-drive'), { kind: 'lucide', name: 'hard-drive' });
  assert.deepEqual(draw('🎬'), { kind: 'text', text: '🎬' });
});

test('uses the initial for empty and unknown icons', () => {
  for (const icon of ['', 'brand:none', 'lucide:none', 'lucide:constructor'])
    assert.deepEqual(draw(icon), initialOfName, icon);
});

test('loads images only from the connected server', () => {
  assert.deepEqual(draw(`${server}/icon.png`), { kind: 'image', url: `${server}/icon.png` });
  for (const icon of [
    'https://cdn.example.net/icon.png',
    'http://homora.example.com/icon.png',
    'https://homora.example.com.example.net/icon.png',
    'https://user:secret@homora.example.com/icon.png',
    'ftp://homora.example.com/icon.png',
  ])
    assert.deepEqual(draw(icon), initialOfName, icon);
});

test('bundles every brand logo', () => {
  const source = readFileSync(new URL('../../ui/brand-assets.ts', import.meta.url), 'utf8');
  const bundled = [...source.matchAll(/assets\/([a-z0-9-]+)\.svg/g)].map((match) => match[1]);
  // Run `node clients/mobile/generate-brand-assets.mjs` if this fails.
  assert.deepEqual([...bundled].sort(), [...BRAND_ICON_NAMES].sort());
});

import { expect, it } from 'vitest';
import { qrPng, qrSvg } from '@/components/qr-picture';
import { decodeQrPng, decodeQrSvg } from './qr-test-raster';

const destination = 'https://files.example/library';
const encoded = 'https://files.example/caf%C3%A9';

it('decodes a synthetic destination from the svg and the png', async () => {
  const svg = qrSvg(destination);
  const png = await qrPng(destination);
  if (!svg || !png) throw new Error('missing code');
  expect(svg).toContain('fill="#ffffff"');
  expect(svg).toContain('fill="#000000"');
  expect(decodeQrSvg(svg)).toBe(destination);
  expect(decodeQrPng(png)).toBe(destination);
  const unicodeSvg = qrSvg(encoded);
  const unicodePng = await qrPng(encoded);
  if (!unicodeSvg || !unicodePng) throw new Error('missing unicode code');
  expect(decodeQrSvg(unicodeSvg)).toBe(encoded);
  expect(decodeQrPng(unicodePng)).toBe(encoded);
  expect(qrSvg('otpauth://totp/Example?secret=SYNTHETIC')).toContain('<svg');
  expect(qrSvg('x'.repeat(5000))).toBeNull();
});

import { inflateSync } from 'node:zlib';
import jsQR from 'jsqr';

/**
 * Test-only reader. Product code does not import it, so the decoder stays out of the app bundle.
 * It checks the file bytes and returns the address without opening that address.
 */

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function raster(
  width: number,
  height: number,
  dark: (x: number, y: number) => boolean,
): Uint8ClampedArray {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const color = dark(x, y) ? 0 : 255;
      const pixel = (y * width + x) * 4;
      data[pixel] = color;
      data[pixel + 1] = color;
      data[pixel + 2] = color;
      data[pixel + 3] = 255;
    }
  }
  return data;
}

export function decodeQrSvg(svg: string): string | null {
  const side = Number(/viewBox="0 0 (\d+) \1"/u.exec(svg)?.[1]);
  if (!Number.isInteger(side) || side < 1) return null;
  const path = /<path d="([^"]*)"/u.exec(svg)?.[1] ?? '';
  const dark = new Set<string>();
  for (const match of path.matchAll(/M(\d+) (\d+)h1v1h-1z/gu)) dark.add(`${match[1]},${match[2]}`);
  const scale = 4;
  const width = side * scale;
  const pixels = raster(width, width, (x, y) =>
    dark.has(`${Math.floor(x / scale)},${Math.floor(y / scale)}`),
  );
  return jsQR(pixels, width, width, { inversionAttempts: 'dontInvert' })?.data ?? null;
}

export function decodeQrPng(bytes: Uint8Array): string | null {
  const signature = [137, 80, 78, 71, 13, 10, 26, 10];
  if (signature.some((byte, index) => bytes[index] !== byte)) return null;
  let offset = 8;
  let width = 0;
  let height = 0;
  const parts: Uint8Array[] = [];
  while (offset + 12 <= bytes.length) {
    const length = new DataView(bytes.buffer, bytes.byteOffset + offset, 4).getUint32(0);
    const body = bytes.subarray(offset + 4, offset + 8 + length);
    const crc = new DataView(bytes.buffer, bytes.byteOffset + offset + 8 + length, 4).getUint32(0);
    if (crc32(body) !== crc) return null;
    const type = new TextDecoder().decode(bytes.subarray(offset + 4, offset + 8));
    const data = bytes.subarray(offset + 8, offset + 8 + length);
    if (type === 'IHDR') {
      const header = new DataView(data.buffer, data.byteOffset, data.byteLength);
      width = header.getUint32(0);
      height = header.getUint32(4);
      if (data[8] !== 8 || data[9] !== 6) return null;
    } else if (type === 'IDAT') parts.push(data);
    else if (type === 'IEND') break;
    offset += 12 + length;
  }
  if (width < 1 || height < 1 || parts.length === 0) return null;
  const raw = inflateSync(concat(parts));
  const rowBytes = 1 + width * 4;
  if (raw.length !== rowBytes * height) return null;
  const pixels = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    if (raw[y * rowBytes] !== 0) return null;
    pixels.set(raw.subarray(y * rowBytes + 1, (y + 1) * rowBytes), y * width * 4);
  }
  return jsQR(pixels, width, height, { inversionAttempts: 'dontInvert' })?.data ?? null;
}

function concat(parts: readonly Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

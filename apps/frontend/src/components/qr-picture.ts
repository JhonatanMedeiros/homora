// The published types are `export =`, so the callable value is the default import.
// oxlint-disable-next-line import/no-named-as-default
import qrcode from 'qrcode-generator';

const MARGIN = 4;
/** Pixels per module. Four keeps a version-40 code inside the pixel cap and readable. */
export const QR_PNG_SCALE = 4;
const PNG_MAX_SIDE = 1024;

export type QrDrawing = {
  path: string;
  side: number;
  dark: readonly (readonly boolean[])[];
};

/** Dark modules on a white quiet zone. Returns null when the text does not fit in a code. */
export function qrDrawing(value: string): QrDrawing | null {
  try {
    const qr = qrcode(0, 'M');
    qr.addData(value);
    qr.make();
    const count = qr.getModuleCount();
    const side = count + MARGIN * 2;
    const dark = Array.from({ length: side }, () => Array.from({ length: side }, () => false));
    let path = '';
    for (let row = 0; row < count; row++) {
      for (let column = 0; column < count; column++) {
        if (!qr.isDark(row, column)) continue;
        const x = column + MARGIN;
        const y = row + MARGIN;
        const rowBits = dark[y];
        if (!rowBits) continue;
        rowBits[x] = true;
        path += `M${x} ${y}h1v1h-1z`;
      }
    }
    return { path, side, dark };
  } catch {
    return null;
  }
}

/** Standalone SVG of the same modules the on-screen code draws. */
export function qrSvg(value: string): string | null {
  const drawing = qrDrawing(value);
  if (!drawing) return null;
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${drawing.side} ${drawing.side}" shape-rendering="crispEdges">`,
    `<rect width="${drawing.side}" height="${drawing.side}" fill="#ffffff"/>`,
    `<path d="${drawing.path}" fill="#000000"/>`,
    '</svg>',
    '',
  ].join('\n');
}

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Uint8Array): Uint8Array {
  const typeBytes = new TextEncoder().encode(type);
  const body = new Uint8Array(typeBytes.length + data.length);
  body.set(typeBytes, 0);
  body.set(data, typeBytes.length);
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  out.set(body, 4);
  view.setUint32(8 + data.length, crc32(body));
  return out;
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

function arrayBuffer(data: Uint8Array): ArrayBuffer {
  const copy = new ArrayBuffer(data.byteLength);
  new Uint8Array(copy).set(data);
  return copy;
}

async function deflate(data: Uint8Array): Promise<Uint8Array> {
  const stream = new CompressionStream('deflate');
  const writer = stream.writable.getWriter();
  await writer.write(arrayBuffer(data));
  await writer.close();
  return new Uint8Array(await new Response(stream.readable).arrayBuffer());
}

/** Local PNG. White background, dark modules, same quiet zone as the SVG. */
export async function qrPng(value: string): Promise<Uint8Array | null> {
  const drawing = qrDrawing(value);
  if (!drawing) return null;
  const side = drawing.side * QR_PNG_SCALE;
  if (side > PNG_MAX_SIDE) return null;
  const rowBytes = 1 + side * 4;
  const raw = new Uint8Array(rowBytes * side);
  for (let y = 0; y < side; y++) {
    const moduleY = Math.floor(y / QR_PNG_SCALE);
    const row = drawing.dark[moduleY];
    const start = y * rowBytes + 1;
    for (let x = 0; x < side; x++) {
      const on = row?.[Math.floor(x / QR_PNG_SCALE)] === true;
      const color = on ? 0 : 255;
      const pixel = start + x * 4;
      raw[pixel] = color;
      raw[pixel + 1] = color;
      raw[pixel + 2] = color;
      raw[pixel + 3] = 255;
    }
  }
  const header = new Uint8Array(13);
  const view = new DataView(header.buffer);
  view.setUint32(0, side);
  view.setUint32(4, side);
  header[8] = 8;
  header[9] = 6;
  const signature = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return concat([
    signature,
    chunk('IHDR', header),
    chunk('IDAT', await deflate(raw)),
    chunk('IEND', new Uint8Array()),
  ]);
}

/** Turns one uploaded file into the static WebP that is stored, or says why it cannot be. */
import { createHash } from 'node:crypto';
import sharp from 'sharp';
import {
  ICON_FILE_MAX_BYTES,
  ICON_MAX_SIDE,
  ICON_SVG_MAX_BYTES,
  rgbToHex,
  type IconRejection,
  type IconTone,
} from '@homora/shared';
import { isSvg, isUnsafeSvg } from './svg.js';

export type ProcessedIcon = {
  data: Buffer;
  width: number;
  height: number;
  /** Mean colour of the opaque pixels, `#rrggbb`. */
  average: string;
  sha256: string;
  originalBytes: number;
};

const MAX_PIXELS = 4096 * 4096;
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/** The type comes from the bytes, never from the file name. */
function sniff(data: Buffer): 'png' | 'jpeg' | 'webp' | 'svg' | null {
  if (data.subarray(0, 8).equals(PNG)) return 'png';
  if (data.length >= 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) return 'jpeg';
  if (data.toString('latin1', 0, 4) === 'RIFF' && data.toString('latin1', 8, 12) === 'WEBP')
    return 'webp';
  return isSvg(data) ? 'svg' : null;
}

/** APNG carries an `acTL` chunk before the image data; libvips reads only its first frame. */
function isAnimatedPng(data: Buffer) {
  let offset = 8;
  while (offset + 8 <= data.length) {
    const type = data.toString('latin1', offset + 4, offset + 8);
    if (type === 'acTL') return true;
    if (type === 'IDAT' || type === 'IEND') return false;
    offset += 12 + data.readUInt32BE(offset);
  }
  return false;
}

async function averageColor(data: Buffer) {
  const pixels = await sharp(data)
    .resize({ width: 32, height: 32, fit: 'inside' })
    .ensureAlpha()
    .raw()
    .toBuffer();
  const sum = [0, 0, 0];
  let weight = 0;
  for (let at = 0; at + 3 < pixels.length; at += 4) {
    const alpha = pixels[at + 3]! / 255;
    for (let channel = 0; channel < 3; channel += 1) sum[channel]! += pixels[at + channel]! * alpha;
    weight += alpha;
  }
  const [r, g, b] = sum.map((value) => (weight > 0 ? value / weight : 128));
  return rgbToHex([r!, g!, b!]);
}

export function toneOf(average: string): IconTone {
  const [r, g, b] = [1, 3, 5].map((at) => Number.parseInt(average.slice(at, at + 2), 16));
  const light = (0.2126 * r! + 0.7152 * g! + 0.0722 * b!) / 255;
  if (light < 0.25) return 'dark';
  return light > 0.8 ? 'light' : 'neutral';
}

/** A vector is drawn at the size it is shown at, so a tiny view box does not come out blurred. */
async function drawingDensity(data: Buffer) {
  const { width = 0, height = 0 } = await sharp(data).metadata();
  const side = Math.max(width, height);
  return side > 0 ? Math.min(2400, Math.max(1, Math.round((72 * ICON_MAX_SIDE) / side))) : 72;
}

export async function processIcon(input: Buffer): Promise<ProcessedIcon | IconRejection> {
  if (input.length > ICON_FILE_MAX_BYTES) return 'too-large';
  const kind = sniff(input);
  if (!kind) return 'type';
  if (kind === 'svg') {
    if (input.length > ICON_SVG_MAX_BYTES) return 'too-large';
    if (isUnsafeSvg(input)) return 'svg-unsafe';
  }
  if (kind === 'png' && isAnimatedPng(input)) return 'animated';
  try {
    const options =
      kind === 'svg' ? { density: await drawingDensity(input) } : { failOn: 'error' as const };
    const source = sharp(input, { ...options, limitInputPixels: MAX_PIXELS });
    const meta = await source.metadata();
    if ((meta.pages ?? 1) > 1) return 'animated';
    if ((meta.width ?? 0) * (meta.height ?? 0) > MAX_PIXELS) return 'dimensions';
    const { data, info } = await source
      .rotate()
      .resize({
        width: ICON_MAX_SIDE,
        height: ICON_MAX_SIDE,
        fit: 'inside',
        withoutEnlargement: true,
      })
      // Re-encoding drops all metadata.
      .webp({ lossless: true })
      .toBuffer({ resolveWithObject: true });
    return {
      data,
      width: info.width,
      height: info.height,
      average: await averageColor(data),
      sha256: createHash('sha256').update(data).digest('hex'),
      originalBytes: input.length,
    };
  } catch (error) {
    return error instanceof Error && /pixel limit/i.test(error.message) ? 'dimensions' : 'invalid';
  }
}

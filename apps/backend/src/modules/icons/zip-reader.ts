/**
 * A reader for icon packs: only what is needed of ZIP, with everything unsafe refused. Entries
 * are never written to disk under their own names.
 */
import { inflateRawSync } from 'node:zlib';
import {
  ICON_BATCH_MAX,
  ICON_BATCH_MAX_BYTES,
  ICON_FILE_MAX_BYTES,
  type IconRejection,
} from '@homora/shared';

/** The archive as a whole cannot be trusted or read. */
export class ArchiveRejected extends Error {
  readonly code: 'icon-archive-invalid' | 'icon-batch-too-large';
  constructor(code: 'icon-archive-invalid' | 'icon-batch-too-large') {
    super(code);
    this.code = code;
    this.name = 'ArchiveRejected';
  }
}

export type ArchiveEntry = { name: string; data: Buffer } | { name: string; reason: IconRejection };

const END = 0x06054b50;
const CENTRAL = 0x02014b50;
const LOCAL = 0x04034b50;
const SYMLINK = 0o120000;
const EXPANSION_MAX_BYTES = 2 * ICON_BATCH_MAX_BYTES;
const NESTED_EXTENSION = /\.(zip|tar|gz|tgz|7z|rar|bz2|xz|jar)$/i;

const startsLikeArchive = (data: Buffer) =>
  [Buffer.from('PK\u0003\u0004'), Buffer.from([0x1f, 0x8b]), Buffer.from('Rar!')].some((magic) =>
    data.subarray(0, magic.length).equals(magic),
  ) ||
  data.toString('latin1', 0, 2) === '7z' ||
  data.toString('latin1', 257, 262) === 'ustar';

const unsafePath = (name: string) =>
  name.includes('\\') ||
  name.includes('\0') ||
  name.startsWith('/') ||
  /^[a-z]:/i.test(name) ||
  name.split('/').includes('..');

/** Folders and the bookkeeping files some systems add are not icons. */
const ignored = (name: string) =>
  name.endsWith('/') || name.startsWith('__MACOSX/') || /(^|\/)\.[^/]*$/.test(name);

function endRecord(zip: Buffer) {
  for (let at = zip.length - 22; at >= Math.max(0, zip.length - 22 - 0xffff); at -= 1)
    if (zip.readUInt32LE(at) === END) return at;
  throw new ArchiveRejected('icon-archive-invalid');
}

type CentralEntry = {
  name: string;
  flags: number;
  method: number;
  compressed: number;
  size: number;
  link: boolean;
  offset: number;
};

function centralEntries(zip: Buffer): CentralEntry[] {
  const end = endRecord(zip);
  const disk = zip.readUInt16LE(end + 4);
  const total = zip.readUInt16LE(end + 10);
  let at = zip.readUInt32LE(end + 16);
  // Spanned and ZIP64 archives are far beyond what a set of icons needs.
  if (disk !== 0 || total === 0xffff || at === 0xffffffff)
    throw new ArchiveRejected('icon-archive-invalid');
  if (total > 10 * ICON_BATCH_MAX) throw new ArchiveRejected('icon-batch-too-large');
  const entries: CentralEntry[] = [];
  for (let index = 0; index < total; index += 1) {
    if (at + 46 > zip.length || zip.readUInt32LE(at) !== CENTRAL)
      throw new ArchiveRejected('icon-archive-invalid');
    const nameLength = zip.readUInt16LE(at + 28);
    const unix = zip.readUInt16LE(at + 4) >> 8 === 3;
    entries.push({
      name: zip.toString('utf8', at + 46, at + 46 + nameLength),
      flags: zip.readUInt16LE(at + 8),
      method: zip.readUInt16LE(at + 10),
      compressed: zip.readUInt32LE(at + 20),
      size: zip.readUInt32LE(at + 24),
      link: unix && ((zip.readUInt32LE(at + 38) >>> 16) & 0o170000) === SYMLINK,
      offset: zip.readUInt32LE(at + 42),
    });
    at += 46 + nameLength + zip.readUInt16LE(at + 30) + zip.readUInt16LE(at + 32);
  }
  return entries;
}

function content(zip: Buffer, entry: CentralEntry): Buffer | IconRejection {
  const at = entry.offset;
  if (at + 30 > zip.length || zip.readUInt32LE(at) !== LOCAL) return 'invalid';
  const start = at + 30 + zip.readUInt16LE(at + 26) + zip.readUInt16LE(at + 28);
  const packed = zip.subarray(start, start + entry.compressed);
  if (packed.length !== entry.compressed) return 'invalid';
  if (entry.method === 0) return packed.length > ICON_FILE_MAX_BYTES ? 'too-large' : packed;
  if (entry.method !== 8) return 'invalid';
  try {
    // The limit is on what comes out, whatever the archive claims.
    return inflateRawSync(packed, { maxOutputLength: ICON_FILE_MAX_BYTES });
  } catch (error) {
    return error instanceof RangeError ? 'too-large' : 'invalid';
  }
}

function readEntry(zip: Buffer, entry: CentralEntry): ArchiveEntry {
  const { name } = entry;
  const refuse = (reason: IconRejection) => ({ name, reason });
  if (unsafePath(name)) return refuse('path');
  if (entry.link) return refuse('link');
  if ((entry.flags & 1) !== 0) return refuse('encrypted');
  if (NESTED_EXTENSION.test(name)) return refuse('nested');
  if (entry.size > ICON_FILE_MAX_BYTES) return refuse('too-large');
  const data = content(zip, entry);
  if (typeof data === 'string') return refuse(data);
  return startsLikeArchive(data) ? refuse('nested') : { name, data };
}

export const isZip = (data: Buffer) => data.length >= 4 && data.readUInt32LE(0) === LOCAL;

export function readZip(zip: Buffer): ArchiveEntry[] {
  if (zip.length < 22) throw new ArchiveRejected('icon-archive-invalid');
  const entries = centralEntries(zip).filter((entry) => !ignored(entry.name));
  if (entries.length > ICON_BATCH_MAX) throw new ArchiveRejected('icon-batch-too-large');
  let expanded = 0;
  return entries.map((entry) => {
    const result = readEntry(zip, entry);
    if ('data' in result) expanded += result.data.length;
    if (expanded > EXPANSION_MAX_BYTES) throw new ArchiveRejected('icon-batch-too-large');
    return result;
  });
}

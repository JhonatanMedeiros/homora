/** The files of one upload, with archives opened, each processed or refused with a reason. */
import {
  ICON_BATCH_MAX,
  ICON_BATCH_MAX_BYTES,
  iconNameFrom,
  type IconFile,
  type IconRejection,
} from '@homora/shared';
import { processIcon, type ProcessedIcon } from './icon-processing.js';
import { ArchiveRejected, isZip, readZip } from './zip-reader.js';

export type BatchItem = {
  key: string;
  name: string;
} & ({ icon: ProcessedIcon } | { reason: IconRejection });

type Source = { key: string; file: string } & ({ data: Buffer } | { reason: IconRejection });

function expand(files: readonly IconFile[]): Source[] {
  let received = 0;
  const sources = files.flatMap((file, index): Source[] => {
    const data = Buffer.from(file.data, 'base64');
    received += data.length;
    if (received > ICON_BATCH_MAX_BYTES) throw new ArchiveRejected('icon-batch-too-large');
    if (!isZip(data)) return [{ key: String(index), file: file.name, data }];
    return readZip(data).map((entry, at) =>
      Object.assign({ key: `${index}:${at}`, file: entry.name }, entry),
    );
  });
  if (sources.length > ICON_BATCH_MAX) throw new ArchiveRejected('icon-batch-too-large');
  return sources;
}

/** Processed one at a time: a batch must not hold a hundred decoded pictures at once. */
export async function readBatch(files: readonly IconFile[]): Promise<BatchItem[]> {
  const items: BatchItem[] = [];
  for (const source of expand(files)) {
    const base = { key: source.key, name: iconNameFrom(source.file) };
    // oxlint-disable-next-line eslint/no-await-in-loop -- one decode at a time bounds memory
    const result = 'data' in source ? await processIcon(source.data) : source.reason;
    items.push(
      typeof result === 'string' ? { ...base, reason: result } : { ...base, icon: result },
    );
  }
  return items;
}

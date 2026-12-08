// Writes `.gz` and `.br` siblings of the built text files, which nginx serves as they are
// (`gzip_static`, `brotli_static`). Compressing once at build time affords the highest levels.
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { brotliCompress, constants, gzip } from 'node:zlib';

const TEXT = /\.(?:css|html|js|json|svg|webmanifest)$/u;
// Below this a compressed copy saves less than a network packet.
const MIN_BYTES = 1024;

const brotli = promisify(brotliCompress);
const gz = promisify(gzip);

export async function precompress(directory) {
  const entries = await readdir(directory, { recursive: true, withFileTypes: true });
  const written = await Promise.all(
    entries
      .filter((entry) => entry.isFile() && TEXT.test(entry.name))
      .map(async (entry) => {
        const path = join(entry.parentPath, entry.name);
        const source = await readFile(path);
        if (source.length < MIN_BYTES) return null;
        await Promise.all([
          gz(source, { level: constants.Z_BEST_COMPRESSION }).then((data) =>
            writeFile(`${path}.gz`, data),
          ),
          brotli(source, {
            params: { [constants.BROTLI_PARAM_QUALITY]: constants.BROTLI_MAX_QUALITY },
          }).then((data) => writeFile(`${path}.br`, data)),
        ]);
        return path;
      }),
  );
  return written.filter(Boolean);
}

if (process.argv[1] && resolve(process.argv[1]) === import.meta.filename) {
  const directory = process.argv[2];
  if (!directory) throw new Error('Usage: node docker/precompress.mjs <directory>');
  console.log(`Precompressed ${(await precompress(directory)).length} files.`);
}

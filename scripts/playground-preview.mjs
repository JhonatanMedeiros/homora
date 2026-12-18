#!/usr/bin/env node
/**
 * Simple static preview server for Homora Playground (`apps/playground/dist`).
 * Requires no backend, database, or runtime API. Supports root (`/`) or a configured subpath
 * via `--base /subpath/` (or `PLAYGROUND_BASE`).
 */
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

function normalizeBase(raw) {
  if (!raw || raw === '/') return '/';
  const lead = raw.startsWith('/') ? raw : `/${raw}`;
  return lead.endsWith('/') ? lead : `${lead}/`;
}

function parseArgs(argv) {
  let port = Number(process.env.HOMORA_PLAYGROUND_PREVIEW_PORT ?? 4175);
  let base = normalizeBase(process.env.PLAYGROUND_BASE);
  let dir = resolve(import.meta.dirname, '../apps/playground/dist');
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--port' && argv[i + 1]) {
      port = Number(argv[i + 1]);
      i += 1;
    } else if (arg === '--base' && argv[i + 1]) {
      base = normalizeBase(argv[i + 1]);
      i += 1;
    } else if (arg === '--dir' && argv[i + 1]) {
      dir = resolve(argv[i + 1]);
      i += 1;
    }
  }
  return { port, base, dir };
}

export function createPlaygroundStaticServer({ dir, base = '/' }) {
  const normalizedBase = normalizeBase(base);
  const rootDir = resolve(dir);

  return createServer((req, res) => {
    void (async () => {
      const method = req.method ?? 'GET';
      if (method !== 'GET' && method !== 'HEAD') {
        res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Method Not Allowed');
        return;
      }

      const url = new URL(req.url ?? '/', 'http://127.0.0.1');
      const { pathname } = url;

      // Redirect bare subpath without trailing slash (e.g. `/demo` -> `/demo/`).
      if (normalizedBase !== '/' && pathname === normalizedBase.slice(0, -1)) {
        res.writeHead(302, { Location: normalizedBase });
        res.end();
        return;
      }

      if (!pathname.startsWith(normalizedBase)) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Not Found');
        return;
      }

      let relPath = pathname.slice(normalizedBase.length);
      if (!relPath || relPath.endsWith('/')) relPath += 'index.html';

      const decoded = decodeURIComponent(relPath);
      const candidate = resolve(rootDir, normalize(decoded).replace(/^\/+/, ''));
      if (!candidate.startsWith(`${rootDir}/`) && candidate !== rootDir) {
        res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Forbidden');
        return;
      }

      try {
        const info = await stat(candidate);
        if (!info.isFile()) throw new Error('Not a file');
        const data = await readFile(candidate);
        const ext = extname(candidate).toLowerCase();
        const cacheControl =
          ext === '.html' ? 'no-cache, must-revalidate' : 'public, max-age=31536000, immutable';
        res.writeHead(200, {
          'Content-Type': MIME_TYPES[ext] ?? 'application/octet-stream',
          'Cache-Control': cacheControl,
          'X-Frame-Options': 'DENY',
          'X-Content-Type-Options': 'nosniff',
          'Referrer-Policy': 'strict-origin-when-cross-origin',
          'Content-Security-Policy':
            "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'none'; frame-ancestors 'none'; base-uri 'self'",
        });
        if (method === 'HEAD') res.end();
        else res.end(data);
      } catch {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Not Found');
      }
    })();
  });
}

const isMain = process.argv[1] && resolve(process.argv[1]) === resolve(import.meta.filename);
if (isMain) {
  const { port, base, dir } = parseArgs(process.argv.slice(2));
  const server = createPlaygroundStaticServer({ dir, base });
  server.listen(port, '127.0.0.1', () => {
    const address = server.address();
    const actualPort = typeof address === 'object' && address ? address.port : port;
    console.log(
      `Homora Playground static preview serving ${join(dir)} at http://127.0.0.1:${actualPort}${base}`,
    );
  });
}

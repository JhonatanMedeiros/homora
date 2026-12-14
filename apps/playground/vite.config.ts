import { defaultClientConditions, defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { BRAND_ICON_NAMES } from '@homora/icons';

function normalizeBase(raw: string | undefined): string {
  if (!raw || raw === '/') return '/';
  const withLead = raw.startsWith('/') ? raw : `/${raw}`;
  return withLead.endsWith('/') ? withLead : `${withLead}/`;
}

/**
 * Standalone static Vite build for Homora Playground (`apps/playground/dist/`).
 * Completely isolated from the production Homora frontend and Docker image, with zero backend
 * proxy, zero auth preload, and configurable subpath via `PLAYGROUND_BASE`.
 */
export default defineConfig(() => {
  const base = normalizeBase(process.env.PLAYGROUND_BASE);
  const port = Number(process.env.HOMORA_PLAYGROUND_PORT ?? 5175);
  return {
    base,
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'homora-brand-icons',
        apply: 'build',
        buildStart() {
          for (const name of BRAND_ICON_NAMES) {
            const source = readFileSync(
              fileURLToPath(import.meta.resolve(`@homora/icons/assets/${name}.svg`)),
            );
            this.emitFile({ type: 'asset', fileName: `brand-icons/${name}.svg`, source });
          }
        },
      },
      {
        name: 'homora-brand-icons-dev',
        apply: 'serve',
        configureServer(server) {
          const names = new Set<string>(BRAND_ICON_NAMES);
          server.middlewares.use((req, res, next) => {
            const match = /\/brand-icons\/([a-z0-9-]+)\.svg(?:\?.*)?$/.exec(req.url ?? '');
            if (!match || !names.has(match[1]!)) return next();
            const source = readFileSync(
              fileURLToPath(import.meta.resolve(`@homora/icons/assets/${match[1]}.svg`)),
            );
            res.setHeader('Content-Type', 'image/svg+xml');
            res.end(source);
          });
        },
      },
    ],
    build: {
      outDir: 'dist',
      emptyOutDir: true,
      rolldownOptions: {
        output: {
          strictExecutionOrder: true,
        },
      },
    },
    resolve: {
      alias: { '@': fileURLToPath(new URL('../frontend/src', import.meta.url)) },
      conditions: ['@homora/source', ...defaultClientConditions],
    },
    server: {
      host: '127.0.0.1',
      port,
      strictPort: true,
      headers: {
        'X-Frame-Options': 'DENY',
        'Content-Security-Policy': "frame-ancestors 'none'",
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'strict-origin-when-cross-origin',
      },
    },
  };
});

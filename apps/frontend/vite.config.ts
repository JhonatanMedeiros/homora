import { defaultClientConditions, defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { BRAND_ICON_NAMES } from '@homora/icons';
import { preloadStartup } from './vite-preload-startup.ts';
const root = fileURLToPath(new URL('../../', import.meta.url));
const parsePort = (value: string | undefined, fallback: number) => {
  const port = value === undefined ? fallback : Number(value);
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw new Error('Invalid port in configuration.');
  return port;
};
export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, root, 'HOMORA_'), ...process.env };
  const apiPort = parsePort(env.HOMORA_API_PORT, 3000),
    port = parsePort(env.HOMORA_WEB_PORT, 5173);
  if (port === apiPort) throw new Error('API and web interface ports must be different.');
  return {
    plugins: [
      react(),
      tailwindcss(),
      preloadStartup(),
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
            const match = /^\/brand-icons\/([a-z0-9-]+)\.svg(?:\?.*)?$/.exec(req.url ?? '');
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
      rolldownOptions: {
        output: {
          // Code shared between the split pages is merged by who needs it: dozens of tiny files
          // cost more on HTTP/1.1, the usual case on a local network, than the bytes they save.
          // Merged chunks must still run modules in import order.
          strictExecutionOrder: true,
          codeSplitting: {
            groups: [
              {
                name: 'shared',
                minShareCount: 2,
                entriesAware: true,
                entriesAwareMergeThreshold: 30_000,
              },
            ],
          },
        },
      },
    },
    resolve: {
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
      // Workspace packages are bundled from source, so `bun run dev` reflects edits without a rebuild.
      conditions: ['@homora/source', ...defaultClientConditions],
    },
    server: {
      host: '127.0.0.1',
      port,
      strictPort: true,
      // The same security headers as the image's nginx and the backend (see SECURITY.md).
      headers: {
        'X-Frame-Options': 'DENY',
        'Content-Security-Policy': "frame-ancestors 'none'",
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'strict-origin-when-cross-origin',
      },
      proxy: {
        '/api': `http://127.0.0.1:${apiPort}`,
        '/mcp': `http://127.0.0.1:${apiPort}`,
        '/docker-push': `http://127.0.0.1:${apiPort}`,
      },
    },
  };
});

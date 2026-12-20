import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { isValidTrustedProxy } from '../apps/backend/node_modules/@homora/utils/src/trusted-proxy.mjs';
export { isValidTrustedProxy };
import { resolve } from 'node:path';

export const CONTENT_SECURITY_POLICY = "frame-ancestors 'none'";

export const SECURITY_HEADERS = [
  ['X-Frame-Options', '$homora_frame_options'],
  ['Content-Security-Policy', '$homora_csp'],
  ['X-Content-Type-Options', '$homora_nosniff'],
  ['Referrer-Policy', '$homora_referrer_policy'],
  ['Permissions-Policy', '$homora_permissions_policy'],
];

export const SHUTDOWN_SIGNALS = {
  backend: 'SIGTERM',
  nginx: 'SIGQUIT',
};

const formatSecurityHeaders = (indent) =>
  SECURITY_HEADERS.map(([name, value]) => `${indent}add_header ${name} ${value} always;`).join(
    '\n',
  );

function buildLocations() {
  const locationHeaders = formatSecurityHeaders('      ');
  return `    location = /api/appearance/background {
      client_max_body_size 3m;
      proxy_http_version 1.1;
      proxy_pass http://127.0.0.1:3000;
      proxy_set_header Host $http_host;
      proxy_set_header X-Real-IP $remote_addr;
      proxy_set_header X-Forwarded-For $remote_addr;
      proxy_set_header X-Forwarded-Proto $scheme;
    }
    location ~ ^/api/appearance/(assets|themes)/ {
      client_max_body_size 3m;
      proxy_http_version 1.1;
      proxy_pass http://127.0.0.1:3000;
      proxy_set_header Host $http_host;
      proxy_set_header X-Real-IP $remote_addr;
      proxy_set_header X-Forwarded-For $remote_addr;
      proxy_set_header X-Forwarded-Proto $scheme;
    }
    location ~ ^/api/config/import/ {
      client_max_body_size 3m;
      proxy_http_version 1.1;
      proxy_pass http://127.0.0.1:3000;
      proxy_set_header Host $http_host;
      proxy_set_header X-Real-IP $remote_addr;
      proxy_set_header X-Forwarded-For $remote_addr;
      proxy_set_header X-Forwarded-Proto $scheme;
    }
    location ~ ^/(api/|mcp$|docker-push/(inventory|state|checks|capacity)$) {
      client_max_body_size 1m;
      proxy_http_version 1.1;
      proxy_pass http://127.0.0.1:3000;
      proxy_set_header Host $http_host;
      proxy_set_header X-Real-IP $remote_addr;
      proxy_set_header X-Forwarded-For $remote_addr;
      proxy_set_header X-Forwarded-Proto $scheme;
    }
    location /assets/ {
      add_header Cache-Control "public, max-age=31536000, immutable" always;
${locationHeaders}
    }
    location = /index.html {
      add_header Cache-Control "no-cache" always;
${locationHeaders}
    }
    location / { try_files $uri $uri/ /index.html; }`;
}

export function buildNginxConfig(proxy) {
  const serverHeaders = formatSecurityHeaders('    ');
  return `
# Debian ships brotli as a dynamic module (package libnginx-mod-http-brotli-static).
load_module /usr/lib/nginx/modules/ngx_http_brotli_static_module.so;
pid /tmp/homora-nginx.pid;
error_log /dev/stderr warn;
worker_processes 1;
worker_shutdown_timeout 2s;
events { worker_connections 1024; }
http {
  include /etc/nginx/mime.types;
  default_type application/octet-stream;
  access_log off;
  client_body_temp_path /tmp/homora-client-body;
  proxy_temp_path /tmp/homora-proxy;
  fastcgi_temp_path /tmp/homora-fastcgi;
  uwsgi_temp_path /tmp/homora-uwsgi;
  scgi_temp_path /tmp/homora-scgi;
  set_real_ip_from ${proxy};
  real_ip_header X-Forwarded-For;
  real_ip_recursive on;
  # Security headers for static files and nginx's own errors. The backend already sends them (with
  # a stricter value on some routes), so each is added only when the proxied response lacks it; a
  # location that adds its own add_header must repeat these. Same as docker/default.conf.template.
  map $upstream_http_x_frame_options $homora_frame_options { "" "DENY"; default ""; }
  map $upstream_http_content_security_policy $homora_csp { "" "frame-ancestors 'none'"; default ""; }
  map $upstream_http_x_content_type_options $homora_nosniff { "" "nosniff"; default ""; }
  map $upstream_http_referrer_policy $homora_referrer_policy {
    "" "strict-origin-when-cross-origin";
    default "";
  }
  map $upstream_http_permissions_policy $homora_permissions_policy {
    "" "camera=(), microphone=(), geolocation=()";
    default "";
  }
  server {
    listen 8080;
    server_name _;
    server_tokens off;
    root /usr/share/nginx/html;
    index index.html;
    # The build writes .br and .gz copies of the static files; API answers are compressed live.
    brotli_static on;
    gzip_static on;
    gzip on;
    gzip_comp_level 6;
    gzip_vary on;
    gzip_proxied any;
    gzip_types text/plain text/css application/json application/javascript image/svg+xml;
${serverHeaders}
${buildLocations()}
  }
}`;
}

export function createShutdownHandler(processes, { timeoutMs = 10000, setExitCode } = {}) {
  let stopping = false;
  return {
    isStopping: () => stopping,
    stop(code) {
      if (stopping) return;
      stopping = true;
      if (setExitCode) setExitCode(code);
      else process.exitCode = code;
      for (const { child, stopSignal } of processes)
        if (child.exitCode === null) child.kill(stopSignal);
      const timer = setTimeout(() => {
        for (const { child } of processes) if (child.exitCode === null) child.kill('SIGKILL');
      }, timeoutMs);
      timer.unref();
    },
  };
}

function main() {
  const proxy = process.env.HOMORA_TRUSTED_PROXY || '127.0.0.1';
  if (!isValidTrustedProxy(proxy)) {
    console.error('HOMORA_TRUSTED_PROXY must be an IP address or CIDR.');
    process.exit(1);
  }
  writeFileSync('/tmp/homora-nginx.conf', buildNginxConfig(proxy), { mode: 0o600 });
  const env = {
    ...process.env,
    HOMORA_BIND_HOST: '127.0.0.1',
    HOMORA_API_PORT: '3000',
    HOMORA_WEB_PORT: '8080',
    HOMORA_TRUST_PROXY: '127.0.0.1',
  };
  const processes = [
    {
      child: spawn(process.execPath, ['--aot-program-file', 'apps/backend/dist/server.aot'], {
        env,
        stdio: 'inherit',
      }),
      stopSignal: SHUTDOWN_SIGNALS.backend,
    },
    {
      child: spawn('nginx', ['-c', '/tmp/homora-nginx.conf', '-g', 'daemon off;'], {
        env,
        stdio: 'inherit',
      }),
      stopSignal: SHUTDOWN_SIGNALS.nginx,
    },
  ];
  const shutdown = createShutdownHandler(processes);
  for (const { child } of processes) {
    child.on('error', (error) => {
      console.error(error.message);
      shutdown.stop(1);
    });
    child.on('exit', (code, signal) => {
      if (!shutdown.isStopping()) {
        console.error(`Homora process exited (${signal || code})`);
        shutdown.stop(code || 1);
      }
    });
  }
  for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => shutdown.stop(0));
}

if (process.argv[1] && resolve(process.argv[1]) === import.meta.filename) main();

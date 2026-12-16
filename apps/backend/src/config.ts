import { resolve } from 'node:path';
import { isValidTrustedProxy } from '@homora/utils/node';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';
import { loadEnvFile } from 'node:process';
import { parseDockerHost } from './modules/discovery/index.js';
import { parseLogLevel } from './core/logger.js';
import { DEFAULT_ALERT_RETENTION } from './modules/notifications/index.js';
import { parseMcpToolSurface } from './modules/agents/index.js';
import {
  parseOidcConfig,
  resolveOidcRedirectOrigin,
  parsePasskeyRpId,
  resolvePasskeyConfig,
} from './modules/auth/index.js';
export const root = fileURLToPath(new URL('../../../', import.meta.url));
function positiveSetting(
  value: string | undefined,
  fallback: number,
  min: number,
  max: number,
  name: string,
) {
  if (value === undefined || value === '') return fallback;
  if (!/^\d+$/u.test(value)) throw new Error(`Invalid ${name}.`);
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < min || parsed > max)
    throw new Error(`Invalid ${name}.`);
  return parsed;
}
function alertRetention(env: NodeJS.ProcessEnv) {
  const days = positiveSetting(
    env.HOMORA_ALERT_HISTORY_DAYS,
    DEFAULT_ALERT_RETENTION.maxAgeMs / 86400000,
    1,
    3650,
    'HOMORA_ALERT_HISTORY_DAYS',
  );
  const maxEntries = positiveSetting(
    env.HOMORA_ALERT_HISTORY_ENTRIES,
    DEFAULT_ALERT_RETENTION.maxEntries,
    100,
    1000000,
    'HOMORA_ALERT_HISTORY_ENTRIES',
  );
  return { maxAgeMs: days * 86400000, maxEntries };
}
export function parseAllowedOrigins(value?: string): string[] {
  if (value === undefined || value.trim() === '') return [];
  const origins = value.split(',').map((part) => part.trim());
  if (origins.some((origin) => !origin)) throw new Error('Invalid allowed origin.');
  return [
    ...new Set(
      origins.map((origin) => {
        let parsed: URL;
        try {
          parsed = new URL(origin);
        } catch {
          throw new Error('Invalid allowed origin.');
        }
        if (
          !['http:', 'https:'].includes(parsed.protocol) ||
          parsed.origin !== origin ||
          parsed.username ||
          parsed.password ||
          (parsed.protocol === 'http:' && !['localhost', '127.0.0.1'].includes(parsed.hostname))
        )
          throw new Error('Invalid allowed origin. Use HTTPS, or HTTP only on localhost.');
        return parsed.origin;
      }),
    ),
  ];
}
const port = (value: string | undefined, fallback: number) => {
  const result = value === undefined ? fallback : Number(value);
  if (!Number.isInteger(result) || result < 1 || result > 65535)
    throw new Error('Invalid port in configuration.');
  return result;
};
export function loadConfig(env: NodeJS.ProcessEnv = process.env) {
  if (env === process.env && existsSync(resolve(root, '.env'))) loadEnvFile(resolve(root, '.env'));
  const apiPort = port(env.HOMORA_API_PORT, 3000);
  const webPort = port(env.HOMORA_WEB_PORT, 5173);
  if (apiPort === webPort) throw new Error('API and web interface ports must be different.');
  const bindHost = env.HOMORA_BIND_HOST ?? '127.0.0.1';
  if (!['127.0.0.1', '0.0.0.0'].includes(bindHost)) throw new Error('Invalid bind host.');
  const allowedOrigins = parseAllowedOrigins(env.HOMORA_ALLOWED_ORIGINS);
  const passkeyRpId = parsePasskeyRpId(env.HOMORA_PASSKEY_RP_ID);
  // Fails at startup when the domain has no matching HTTPS origin.
  resolvePasskeyConfig({ webPort, allowedOrigins, rpId: passkeyRpId });
  const oidc = parseOidcConfig(env, { webPort, allowedOrigins });
  // Needed even without variables: a provider can be configured in the interface.
  const oidcRedirectOrigin = resolveOidcRedirectOrigin(env, { webPort, allowedOrigins });
  const proxyValue = env.HOMORA_TRUST_PROXY;
  let trustProxy: boolean | string[] = false;
  if (proxyValue === 'true') trustProxy = true;
  else if (proxyValue !== undefined && proxyValue !== '' && proxyValue !== 'false') {
    trustProxy = proxyValue.split(',').map((value) => value.trim());
    if (trustProxy.some((value) => !isValidTrustedProxy(value)))
      throw new Error(
        'HOMORA_TRUST_PROXY must be true, false, or a comma-separated list of IP addresses or CIDRs.',
      );
  }
  if (!['true', 'false', undefined, ''].includes(env.HOMORA_ALERT_RESTORE_MODE))
    throw new Error('HOMORA_ALERT_RESTORE_MODE must be true or false.');
  const sessionSecret = env.HOMORA_SESSION_SECRET || undefined;
  const mcpToolSurface = parseMcpToolSurface(env.HOMORA_MCP_TOOLS);
  if (mcpToolSurface === undefined) throw new Error('HOMORA_MCP_TOOLS must be compact or unset.');
  if (sessionSecret !== undefined && sessionSecret.length < 32)
    throw new Error('HOMORA_SESSION_SECRET must have at least 32 characters.');
  return {
    logLevel: parseLogLevel(env.HOMORA_LOG_LEVEL),
    bindHost,
    apiPort,
    webPort,
    allowedOrigins,
    passkeyRpId,
    oidc,
    oidcRedirectOrigin,
    sessionSecret,
    trustProxy,
    alertRestoreMode: env.HOMORA_ALERT_RESTORE_MODE === 'true',
    alertRetention: alertRetention(env),
    developmentMocks: env.HOMORA_DEV_MOCKS === 'true',
    dockerHost: parseDockerHost(env.HOMORA_DOCKER_HOST),
    mcpToolSurface,
    databasePath: resolve(root, env.HOMORA_DATABASE_PATH || 'data/homora.sqlite'),
  };
}

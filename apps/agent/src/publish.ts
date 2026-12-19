import { readFileSync } from 'node:fs';
import https from 'node:https';
import {
  AGENT_CAPACITY_BODY_MAX,
  AGENT_CHECKS_BODY_MAX,
  type AgentCapacityReport,
  type AgentChecksReport,
} from '@homora/shared';
import { readResponse } from './response.js';

const { version } = JSON.parse(
  readFileSync(new URL('../package.json', import.meta.url), 'utf8'),
) as { version: string };

async function post(
  url: string,
  path: string,
  token: string,
  payload: unknown,
  ca: Buffer | undefined,
  limit: number,
) {
  const target = new URL(url);
  if (
    target.protocol !== 'https:' ||
    target.username ||
    target.password ||
    target.pathname !== '/' ||
    target.search ||
    target.hash
  )
    throw new Error('Expected an HTTPS origin');
  if (!/^[a-f0-9]{64}$/u.test(token)) throw new Error('Invalid token');
  const body = JSON.stringify(payload);
  if (Buffer.byteLength(body) > limit) throw new Error('Payload too large');
  const req = https.request(new URL(path, target), {
    method: 'POST',
    ca,
    agent: false,
    headers: {
      authorization: `Bearer ${token}`,
      'user-agent': `HomoraAgent/${version}`,
      'content-type': 'application/json',
      'content-length': Buffer.byteLength(body),
    },
  });
  const result = readResponse(req, 1024);
  req.end(body);
  await result;
}

export function publish(url: string, token: string, inventory: unknown, ca?: Buffer) {
  return post(url, '/docker-push/inventory', token, inventory, ca, 1024 * 1024);
}
export function publishState(url: string, token: string, state: unknown, ca?: Buffer) {
  return post(url, '/docker-push/state', token, state, ca, 512 * 1024);
}
export function publishChecks(url: string, token: string, report: AgentChecksReport, ca?: Buffer) {
  return post(url, '/docker-push/checks', token, report, ca, AGENT_CHECKS_BODY_MAX);
}

/** `HTTP 404` and the like, without anything the server sent back. */
export const statusOf = (error: unknown) =>
  /^HTTP \d{3}$/u.exec(error instanceof Error ? error.message : '')?.[0];

export function publishCapacity(
  url: string,
  token: string,
  report: AgentCapacityReport,
  ca?: Buffer,
) {
  return post(url, '/docker-push/capacity', token, report, ca, AGENT_CAPACITY_BODY_MAX);
}

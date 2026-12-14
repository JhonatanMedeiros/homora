import type { Server } from 'node:http';

export function normalizeBase(base?: string): string;
export function createPlaygroundStaticServer(options?: { dir?: string; base?: string }): Server;

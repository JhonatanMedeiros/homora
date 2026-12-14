import { sql, type AnyColumn } from 'drizzle-orm';
import { containsCredential } from '@homora/shared';
import { KnowledgeError } from './errors.js';

/** Refuses text that carries a credential, at every way into the knowledge base. */
export function refuseCredentials(...texts: string[]) {
  if (texts.some((text) => containsCredential(text))) throw new KnowledgeError('knowledge-secret');
}

/** Whether a column contains the term as written: `%`, `_` and `\` match themselves. */
export function contains(column: AnyColumn, term: string) {
  const pattern = `%${term.replaceAll(/[\\%_]/gu, String.raw`\$&`)}%`;
  return sql`${column} LIKE ${pattern} ESCAPE '\\'`;
}

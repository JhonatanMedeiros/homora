import { MAX_PORTABLE_RUNBOOKS, portableRunbookSchema } from '@homora/contracts';
import { containsCredential, runbookTexts } from '@homora/shared';
import type { ImportDocument, ImportIssue } from './types.js';

/** Reads the `runbooks` of a file as untrusted text; a bad entry is left out and reported. */
export function parseRunbooks(raw: unknown, document: ImportDocument, issues: ImportIssue[]) {
  if (raw === undefined) return;
  if (!Array.isArray(raw) || raw.length > MAX_PORTABLE_RUNBOOKS) {
    issues.push({ path: 'runbooks', code: 'runbook-invalid', severity: 'error' });
    return;
  }
  const seen = new Set<string>();
  document.runbooks = [];
  for (const [index, value] of raw.entries()) {
    const path = `runbooks[${index}]`;
    const parsed = portableRunbookSchema.safeParse(value);
    if (!parsed.success) issues.push({ path, code: 'runbook-invalid', severity: 'error' });
    else if (runbookTexts(parsed.data).some((text) => containsCredential(text)))
      issues.push({ path, code: 'runbook-secret', severity: 'error' });
    else if (seen.has(parsed.data.id))
      issues.push({ path, code: 'duplicate-in-file', severity: 'warning' });
    else {
      seen.add(parsed.data.id);
      document.runbooks.push(parsed.data);
    }
  }
}

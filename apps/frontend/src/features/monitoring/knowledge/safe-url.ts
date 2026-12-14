import { runbookPath } from './paths';

export type RunbookRef = { id: number; uid: string; title: string };

const INTERNAL = /^\/(?!\/|api(?:\/|$))[^\\]*$/u;

/**
 * Where a link in a runbook may lead: the web, a mail address, a screen of Homora or another
 * runbook. Anything else, a script or data address included, is dropped.
 */
export function safeRunbookUrl(url: string, references: readonly RunbookRef[]): string {
  if (url.startsWith('runbook:')) {
    const found = references.find((item) => item.uid === url.slice('runbook:'.length));
    return found ? runbookPath(found.id) : '';
  }
  if (INTERNAL.test(url)) return url;
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'mailto:') return url;
    const web = parsed.protocol === 'http:' || parsed.protocol === 'https:';
    return web && !parsed.username && !parsed.password ? url : '';
  } catch {
    return '';
  }
}

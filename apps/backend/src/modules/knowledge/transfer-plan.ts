import { randomUUID } from 'node:crypto';
import type { PortableRunbook, RunbookContentInput } from '@homora/contracts';
import {
  KNOWLEDGE_LIMITS,
  runbookReferences,
  type ImportIssue,
  type RunbookContent,
} from '@homora/shared';

/** `id` is null for a service the file is still to add. */
export type LocalMonitor = { id: number | null; name: string; url?: string };
export type LocalRunbook = { uid: string; content: RunbookContent };
type Installation = {
  runbooks: readonly LocalRunbook[];
  monitors: readonly LocalMonitor[];
  copy: boolean;
};

export type PlannedRunbook = {
  title: string;
  status: 'new' | 'duplicate' | 'conflict';
  /** Null when nothing is created. */
  content: RunbookContentInput | null;
  uid: string;
  archived: boolean;
  monitorIds: number[];
};

/** What a runbook says, without its title, step ids or the identity its links point at. */
const body = (content: Omit<RunbookContentInput, 'title'>) =>
  JSON.stringify([
    content.purpose,
    content.applicability,
    content.instructions,
    content.steps.map(({ title, detail }) => [title, detail]),
  ]);

const sameTitle = (a: string, b: string) => a.toLocaleLowerCase() === b.toLocaleLowerCase();
const copyNumber = / \(\d+\)$/u;

/** The local runbook that already says this, under this title or a numbered copy of it. */
function twinOf(item: PortableRunbook, local: readonly LocalRunbook[]) {
  const wanted = body(item);
  return local.find(
    ({ uid, content }) =>
      body(content) === wanted &&
      (sameTitle(content.title, item.title) ||
        sameTitle(content.title.replace(copyNumber, ''), item.title) ||
        uid === item.id),
  );
}

function freeTitle(title: string, taken: ReadonlySet<string>) {
  for (let number = 2; ; number += 1) {
    const suffix = ` (${number})`;
    const candidate = `${title.slice(0, KNOWLEDGE_LIMITS.title - suffix.length)}${suffix}`;
    if (!taken.has(candidate.toLocaleLowerCase())) return candidate;
  }
}

/** A monitor is found by address and name, never by an id; anything ambiguous stays unbound. */
function findMonitor(wanted: PortableRunbook['monitors'][number], local: readonly LocalMonitor[]) {
  const sameAddress = local.filter((monitor) => monitor.url === wanted.url);
  const named = sameAddress.filter((monitor) => monitor.name === wanted.name);
  if (named.length === 1) return named[0];
  return wanted.url !== undefined && sameAddress.length === 1 ? sameAddress[0] : undefined;
}

/** Decides for each runbook in the file whether it is added, and under which identity. */
function decide(items: readonly PortableRunbook[], here: Installation) {
  const uids = new Set(here.runbooks.map((book) => book.uid));
  const titles = new Set(here.runbooks.map((book) => book.content.title.toLocaleLowerCase()));
  /** Identity in the file → identity here, where they differ, so links keep their target. */
  const renamed = new Map<string, string>();
  const decisions = items.map((item) => {
    const twin = twinOf(item, here.runbooks);
    if (twin) {
      renamed.set(item.id, twin.uid);
      return { item, status: 'duplicate' as const, add: false, uid: twin.uid, title: item.title };
    }
    const taken = uids.has(item.id) || titles.has(item.title.toLocaleLowerCase());
    if (!taken) {
      titles.add(item.title.toLocaleLowerCase());
      return { item, status: 'new' as const, add: true, uid: item.id, title: item.title };
    }
    if (!here.copy)
      return { item, status: 'conflict' as const, add: false, uid: item.id, title: item.title };
    const title = freeTitle(item.title, titles);
    titles.add(title.toLocaleLowerCase());
    const uid = uids.has(item.id) ? randomUUID() : item.id;
    renamed.set(item.id, uid);
    return { item, status: 'conflict' as const, add: true, uid, title };
  });
  return { decisions, renamed };
}

function relink(item: PortableRunbook, title: string, renamed: ReadonlyMap<string, string>) {
  const link = (text: string) =>
    text.replaceAll(/runbook:([A-Za-z0-9-]{1,64})/gu, (whole, uid: string) => {
      const target = renamed.get(uid);
      return target ? `runbook:${target}` : whole;
    });
  return {
    title,
    purpose: link(item.purpose),
    applicability: link(item.applicability),
    instructions: link(item.instructions),
    steps: item.steps.map(({ id, title: step, detail }) => ({
      ...(id ? { id } : {}),
      title: step,
      detail: link(detail),
    })),
  };
}

export function planRunbooks(items: readonly PortableRunbook[], here: Installation) {
  const { decisions, renamed } = decide(items, here);
  const issues: ImportIssue[] = [];
  const known = new Set([
    ...here.runbooks.map((book) => book.uid),
    ...decisions.filter((decision) => decision.add).map((decision) => decision.uid),
  ]);
  const warn = (path: string, code: ImportIssue['code']) =>
    issues.push({ path, code, severity: 'warning' });
  const entries: PlannedRunbook[] = decisions.map(({ item, status, add, uid, title }) => {
    const path = `runbooks.${item.title}`;
    if (status === 'conflict' && !add) warn(path, 'runbook-conflict');
    const content = add ? relink(item, title, renamed) : null;
    const found = add ? item.monitors.map((wanted) => findMonitor(wanted, here.monitors)) : [];
    if (found.some((monitor) => !monitor)) warn(path, 'runbook-monitor-unresolved');
    if (content && runbookReferences(content).some((target) => !known.has(target)))
      warn(path, 'runbook-reference-unresolved');
    return {
      title,
      status,
      content,
      uid,
      archived: item.archived === true,
      monitorIds: found.flatMap((monitor) => (monitor?.id ? [monitor.id] : [])),
    };
  });
  return { entries, issues };
}

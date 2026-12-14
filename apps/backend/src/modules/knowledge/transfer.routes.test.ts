import { afterEach, describe, expect, it } from 'vitest';
import { parse, stringify } from 'yaml';
import { knowledgeApp } from '../../test-support/knowledge-app.js';

const closing: (() => Promise<unknown>)[] = [];
afterEach(async () => {
  while (closing.length > 0) await closing.pop()!();
});

type Plan = {
  runbooks?: { title: string; status: string }[];
  issues: { code: string }[];
  summary: { newRunbooks?: number };
};
type File = { version: number; runbooks?: { id: string; title: string; instructions: string }[] };

const content = (title: string, instructions = 'Check the mount', detail = '') => ({
  title,
  purpose: '',
  applicability: '',
  instructions,
  steps: [{ title: 'Remount', detail }],
});

/** A hand-written entry pointing at a monitor and a runbook that do not exist. */
const entry = (id: string, detail: string) => ({
  id,
  ...content(`Runbook ${id}`, 'See runbook:missing', detail),
  monitors: [{ name: 'Nowhere', url: 'https://nowhere.example' }],
});

async function install() {
  const lab = await knowledgeApp();
  closing.push(() => lab.app.close());
  const runbook = async (title: string, monitorIds: number[] = [], instructions?: string) =>
    (
      await lab.call('POST', '/api/knowledge/runbooks', {
        content: content(title, instructions),
        monitorIds,
      })
    ).json<{ id: number; uid: string }>();
  const exported = async (withRunbooks = true) =>
    (await lab.call('GET', `/api/config/export?format=yaml${withRunbooks ? '&runbooks=true' : ''}`))
      .body;
  const preview = async (text: string) =>
    (await lab.call('POST', '/api/config/import/preview', { content: text })).json<{ plan: Plan }>()
      .plan;
  const apply = async (text: string, copyRunbooks = false) =>
    (await lab.call('POST', '/api/config/import/apply', { content: text, copyRunbooks })).json<{
      runbooksCreated?: number;
      plan: Plan;
    }>();
  const books = async () =>
    (await lab.call('GET', '/api/knowledge/runbooks')).json<{
      runbooks: { id: number; uid: string; title: string; monitors: { name: string }[] }[];
    }>().runbooks;
  return { ...lab, runbook, exported, preview, apply, books };
}

/** A source installation with a solved incident, two linked runbooks and a run. */
async function source() {
  const from = await install();
  const media = await from.service('Media', 'https://media.example');
  const first = from.incident(media, 1000, 2000);
  await from.call('POST', '/api/knowledge/resolutions', {
    incidentId: first,
    cause: 'storage',
    diagnosis: 'private diagnosis',
    solution: 'private solution',
    prevention: '',
  });
  const base = await from.runbook('Check storage');
  const main = await from.runbook('Recover media', [media], `See runbook:${base.uid}`);
  await from.call('POST', '/api/knowledge/runs', {
    runbookId: main.id,
    incidentId: first,
    startKey: 'transfer-test-run-key',
  });
  return { from, base, main, media };
}

describe('runbooks in a configuration file', () => {
  it('leaves them out unless asked, and never writes memory or runs', async () => {
    const { from } = await source();
    const plain = parse(await from.exported(false)) as File;
    expect(plain.version).toBe(9);
    expect(plain.runbooks).toBeUndefined();
    const text = await from.exported();
    const file = parse(text) as File;
    expect(file.version).toBe(10);
    expect(file.runbooks).toHaveLength(2);
    expect(file.runbooks![1]).toMatchObject({
      title: 'Recover media',
      monitors: [{ name: 'Media', url: 'https://media.example/' }],
    });
    expect(text).not.toMatch(/private|incident|startKey|author|revision/u);
  });

  it('imports into an empty installation and binds by address, then changes nothing', async () => {
    const { from } = await source();
    const text = await from.exported();
    const to = await install();
    const plan = await to.preview(text);
    expect(plan.runbooks?.map((book) => book.status)).toEqual(['new', 'new']);
    expect(plan.issues).toEqual([]);
    expect(await to.books()).toEqual([]);
    expect((await to.apply(text)).runbooksCreated).toBe(2);
    const imported = await to.books();
    expect(imported.find((book) => book.title === 'Recover media')!.monitors).toMatchObject([
      { name: 'Media' },
    ]);
    const again = await to.apply(text);
    expect(again.runbooksCreated).toBeUndefined();
    expect(again.plan.runbooks?.map((book) => book.status)).toEqual(['duplicate', 'duplicate']);
    expect(await to.books()).toEqual(imported);
  });

  it('flags a conflict and adds a copy only when asked, keeping links coherent', async () => {
    const { from, base, main } = await source();
    const text = await from.exported();
    const file = parse(text) as File;
    for (const book of file.runbooks!) book.instructions += ' (changed elsewhere)';
    const changed = stringify(file);
    const skipped = await from.apply(changed);
    expect(skipped.runbooksCreated).toBeUndefined();
    expect(skipped.plan.runbooks?.map((book) => book.status)).toEqual(['conflict', 'conflict']);
    expect(skipped.plan.issues.map((issue) => issue.code)).toContain('runbook-conflict');
    expect(await from.books()).toHaveLength(2);

    expect((await from.apply(changed, true)).runbooksCreated).toBe(2);
    const books = await from.books();
    const copy = books.find((book) => book.title === 'Recover media (2)')!;
    const baseCopy = books.find((book) => book.title === 'Check storage (2)')!;
    const detail = (await from.call('GET', `/api/knowledge/runbooks/${copy.id}`)).json<{
      content: { instructions: string };
    }>();
    expect(detail.content.instructions).toContain(`runbook:${baseCopy.uid}`);
    expect(detail.content.instructions).not.toContain(`runbook:${base.uid}`);
    const original = (await from.call('GET', `/api/knowledge/runbooks/${main.id}`)).json<{
      content: { instructions: string };
    }>();
    expect(original.content.instructions).toBe(`See runbook:${base.uid}`);
    expect((await from.apply(changed, true)).plan.runbooks?.map((book) => book.status)).toEqual([
      'duplicate',
      'conflict',
    ]);
  });

  it('reports what it cannot bind, rejects unsafe entries and reads older files', async () => {
    const to = await install();
    const text = stringify({
      version: 10,
      groups: [],
      runbooks: [
        entry('ok', ''),
        entry('leak', ['password', 'synthetic12345'].join('=')),
        { id: 'broken', title: 'No steps' },
        { ...entry('extra', ''), monitorIds: [1] },
      ],
    });
    const plan = await to.preview(text);
    expect(plan.issues.map((issue) => issue.code).sort()).toEqual([
      'runbook-invalid',
      'runbook-invalid',
      'runbook-monitor-unresolved',
      'runbook-reference-unresolved',
      'runbook-secret',
    ]);
    expect((await to.apply(text)).runbooksCreated).toBe(1);
    expect((await to.books())[0]!.monitors).toEqual([]);

    const legacy = stringify({ version: 1, groups: [{ name: 'Lab', services: [] }] });
    expect((await to.preview(legacy)).runbooks).toBeUndefined();
  });

  it('keeps nothing of a file whose runbooks fail to save', async () => {
    const { from } = await source();
    const text = await from.exported();
    const to = await install();
    to.sqlite.exec(
      "CREATE TRIGGER refuse BEFORE INSERT ON knowledge_runbook_revisions WHEN NEW.title='Recover media' BEGIN SELECT RAISE(ABORT,'refused'); END",
    );
    const response = await to.call('POST', '/api/config/import/apply', { content: text });
    expect(response.statusCode).toBe(500);
    expect(await to.books()).toEqual([]);
    expect(to.sqlite.prepare('SELECT COUNT(*) AS n FROM services').get()).toEqual({ n: 0 });
  });
});

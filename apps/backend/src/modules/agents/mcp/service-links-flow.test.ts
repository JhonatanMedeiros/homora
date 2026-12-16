import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { createDatabase, getSqliteHandle } from '@homora/db';
import { afterEach, describe, expect, it } from 'vitest';
import { createMcp } from './index.js';
import { createProposalService } from '../proposals/index.js';

const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
});

type LinkRow = {
  id: number;
  name: string;
  url: string;
  open_target: string | null;
  type_id: number | null;
  position: number;
};
type ToolText = { content: { text: string }[]; isError?: boolean };

function text(response: unknown) {
  return (response as ToolText).content[0]?.text ?? '';
}
function json(response: unknown) {
  return JSON.parse(text(response)) as Record<string, unknown>;
}
function failed(response: unknown) {
  return (response as ToolText).isError === true;
}

async function fixture(scopes = ['services:read', 'proposals:create']) {
  const storage = createDatabase(':memory:');
  const db = getSqliteHandle(storage.db);
  db.exec(`
    INSERT INTO service_groups(id,name,position,page_id) VALUES(1,'Media',0,1);
    INSERT INTO monitors(id,name) VALUES(1,'Cinema');
    INSERT INTO services(id,url,category,description,position,open_target)
      VALUES(1,'https://cinema.example.test/','Media','',0,'new-tab');
    INSERT INTO link_types(id,name,color,position) VALUES(1,'LAN','green',0);
    INSERT INTO service_links(service_id,type_id,name,url,open_target,position)
      VALUES(1,1,'Painel','https://cinema.example.test/admin?token=synthetic-link-secret','same-tab',0);
  `);
  const proposals = createProposalService(db);
  const identity = proposals.issue('writer', scopes);
  const server = createMcp(db, { token: identity.token });
  const client = new Client({ name: 'service-links-flow', version: '1' });
  const [a, b] = InMemoryTransport.createLinkedPair();
  await Promise.all([client.connect(a), server.connect(b)]);
  cleanups.push(() => {
    storage.close();
  });
  const links = () =>
    db
      .prepare(
        'SELECT id,name,url,open_target,type_id,position FROM service_links WHERE service_id=1 ORDER BY position,id',
      )
      .all() as LinkRow[];
  const audit = (action: string) =>
    db.prepare('SELECT actor,detail FROM audit_events WHERE action=? ORDER BY id').all(action) as {
      actor: string;
      detail: string;
    }[];
  return { db, proposals, identity, client, links, audit };
}

describe('card links through MCP', () => {
  it('shows links in listings, get_service and resources without query secrets', async () => {
    const f = await fixture(['services:read']);
    const listed = await f.client.callTool({ name: 'list_services', arguments: {} });
    expect(text(listed)).toContain('https://cinema.example.test/admin');
    expect(text(listed)).toContain('Painel');
    expect(text(listed)).not.toContain('synthetic-link-secret');
    const group = await f.client.callTool({
      name: 'list_group_services',
      arguments: { group: 1 },
    });
    expect(text(group)).toContain('Painel');
    expect(text(group)).not.toContain('synthetic-link-secret');
    const service = json(await f.client.callTool({ name: 'get_service', arguments: { id: 1 } }));
    expect(service.links).toEqual([
      expect.objectContaining({
        id: 1,
        name: 'Painel',
        url: 'https://cinema.example.test/admin',
        openTarget: 'same-tab',
        type: { id: 1, name: 'LAN', color: 'green' },
      }),
    ]);
    const resource = await f.client.readResource({ uri: 'homora://services/1' });
    const body = (resource.contents[0] as { text: string }).text;
    expect(body).toContain('Painel');
    expect(body).not.toContain('synthetic-link-secret');
    expect((JSON.parse(body) as { links: { url: string }[] }).links[0]?.url).toBe(
      'https://cinema.example.test/admin',
    );
  });

  it('creates, updates, deletes and replaces links only after human approval', async () => {
    const f = await fixture();
    const before = f.links();
    const created = await f.client.callTool({
      name: 'propose_service_links',
      arguments: {
        op: 'create',
        serviceId: 1,
        link: {
          url: 'https://docs.example.test/guide',
          name: 'Docs',
          typeId: 1,
          openTarget: 'same-tab',
        },
      },
    });
    expect(failed(created), text(created)).toBe(false);
    expect(f.links()).toEqual(before);
    const createdId = (json(created) as { id: string }).id;
    expect(f.proposals.decide(createdId, true, 'user:admin')).toBe('approved');
    expect(f.links()).toMatchObject([
      { id: 1, name: 'Painel', position: 0 },
      {
        id: expect.any(Number),
        name: 'Docs',
        url: 'https://docs.example.test/guide',
        type_id: 1,
        open_target: 'same-tab',
        position: 1,
      },
    ]);
    expect(f.audit('service-links-update')).toEqual([{ actor: 'user:admin', detail: 'service:1' }]);

    const second = f.links()[1]!;
    const updated = await f.client.callTool({
      name: 'propose_service_links',
      arguments: {
        op: 'update',
        serviceId: 1,
        id: second.id,
        link: { url: 'https://docs.example.test/new', name: 'Docs novos' },
      },
    });
    expect(failed(updated), text(updated)).toBe(false);
    expect(f.proposals.decide((json(updated) as { id: string }).id, true, 'user:admin')).toBe(
      'approved',
    );
    expect(f.links()[1]).toMatchObject({
      id: second.id,
      name: 'Docs novos',
      url: 'https://docs.example.test/new',
      type_id: null,
      open_target: null,
      position: 1,
    });

    const deleted = await f.client.callTool({
      name: 'propose_service_links',
      arguments: { op: 'delete', serviceId: 1, id: second.id },
    });
    expect(failed(deleted), text(deleted)).toBe(false);
    expect(f.proposals.decide((json(deleted) as { id: string }).id, true, 'user:admin')).toBe(
      'approved',
    );
    expect(f.links()).toMatchObject([{ id: 1, position: 0 }]);

    const replaced = await f.client.callTool({
      name: 'propose_service_links',
      arguments: {
        op: 'set',
        serviceId: 1,
        links: [
          { url: 'https://a.example.test', name: 'A' },
          { url: 'https://b.example.test', name: 'B', openTarget: 'same-tab' },
        ],
      },
    });
    expect(failed(replaced), text(replaced)).toBe(false);
    expect(f.proposals.decide((json(replaced) as { id: string }).id, true, 'user:admin')).toBe(
      'approved',
    );
    expect(f.links()).toMatchObject([
      { name: 'A', url: 'https://a.example.test/', position: 0 },
      { name: 'B', url: 'https://b.example.test/', open_target: 'same-tab', position: 1 },
    ]);
    expect(f.db.prepare('SELECT allow_private FROM monitors WHERE id=1').get()).toEqual({
      allow_private: 0,
    });
    expect(f.audit('service-links-update')).toHaveLength(4);
    expect(f.audit('review')).toHaveLength(4);
  });

  it('accepts private link addresses like the form and leaves allowPrivate and checks alone', async () => {
    const f = await fixture();
    const response = await f.client.callTool({
      name: 'propose_service_links',
      arguments: {
        op: 'create',
        serviceId: 1,
        link: { url: 'http://192.168.1.5:8080', name: 'LAN' },
      },
    });
    expect(failed(response), text(response)).toBe(false);
    expect(f.proposals.decide((json(response) as { id: string }).id, true, 'user:admin')).toBe(
      'approved',
    );
    expect(f.links()).toContainEqual(
      expect.objectContaining({ name: 'LAN', url: 'http://192.168.1.5:8080/' }),
    );
    expect(f.db.prepare('SELECT allow_private, check_url FROM monitors WHERE id=1').get()).toEqual({
      allow_private: 0,
      check_url: null,
    });
  });

  it('rejects unsafe URLs, unknown references and limits without storing proposals', async () => {
    const f = await fixture();
    const invalid = [
      { op: 'create', serviceId: 1, link: { url: 'https://a.example.test/?token=x' } },
      { op: 'create', serviceId: 1, link: { url: 'https://a.example.test/#token' } },
      { op: 'create', serviceId: 1, link: { url: 'http://u:p@a.example.test' } },
      { op: 'create', serviceId: 1, link: { url: 'javascript:alert(1)' } },
      { op: 'create', serviceId: 1, link: { url: 'https://a.example.test', name: 'x'.repeat(81) } },
      {
        op: 'create',
        serviceId: 1,
        link: { url: 'https://a.example.test', typeId: 999 },
      },
      { op: 'create', serviceId: 999, link: { url: 'https://a.example.test' } },
      { op: 'update', serviceId: 1, id: 999, link: { url: 'https://a.example.test' } },
      { op: 'delete', serviceId: 1, id: 999 },
      { op: 'delete', serviceId: 999, id: 1 },
      { op: 'set', serviceId: 1, links: 'not a list' },
    ];
    for (const args of invalid) {
      const response = await f.client.callTool({ name: 'propose_service_links', arguments: args });
      expect(failed(response), `${JSON.stringify(args)}: ${text(response)}`).toBe(true);
    }
    expect(f.db.prepare('SELECT COUNT(*) AS n FROM service_proposals').get()).toEqual({ n: 0 });
    expect(f.links()).toHaveLength(1);

    f.db.exec(`
      INSERT INTO service_links(service_id,name,url,position) VALUES
        (1,'L2','https://l2.example.test/',1),
        (1,'L3','https://l3.example.test/',2),
        (1,'L4','https://l4.example.test/',3),
        (1,'L5','https://l5.example.test/',4),
        (1,'L6','https://l6.example.test/',5),
        (1,'L7','https://l7.example.test/',6),
        (1,'L8','https://l8.example.test/',7),
        (1,'L9','https://l9.example.test/',8),
        (1,'L10','https://l10.example.test/',9);
    `);
    const eleventh = await f.client.callTool({
      name: 'propose_service_links',
      arguments: { op: 'create', serviceId: 1, link: { url: 'https://l11.example.test/' } },
    });
    expect(failed(eleventh)).toBe(true);
    expect(f.db.prepare('SELECT COUNT(*) AS n FROM service_proposals').get()).toEqual({ n: 0 });
  });

  it('batches link changes atomically and rejects the whole batch when one item is invalid', async () => {
    const f = await fixture();
    const created = await f.client.callTool({
      name: 'propose_batch',
      arguments: {
        items: [
          {
            kind: 'service-link',
            change: {
              op: 'update',
              serviceId: 1,
              id: 1,
              link: { url: 'https://cinema.example.test/admin', name: 'Painel novo' },
            },
          },
          {
            kind: 'service-link',
            change: {
              op: 'create',
              serviceId: 1,
              link: { url: 'https://docs.example.test', name: 'Docs' },
            },
          },
        ],
      },
    });
    expect(failed(created), text(created)).toBe(false);
    const body = json(created) as { batchId: string };
    expect(f.proposals.decideBatch(body.batchId, true, 'user:admin')).toBe('approved');
    expect(f.links()).toMatchObject([
      { id: 1, name: 'Painel novo', url: 'https://cinema.example.test/admin', position: 0 },
      { name: 'Docs', url: 'https://docs.example.test/', position: 1 },
    ]);
    expect(f.audit('service-links-update')).toHaveLength(2);

    const before = f.links();
    const proposalsBefore = f.db.prepare('SELECT COUNT(*) AS n FROM service_proposals').get();
    const rejected = await f.client.callTool({
      name: 'propose_batch',
      arguments: {
        items: [
          {
            kind: 'service-link',
            change: { op: 'create', serviceId: 1, link: { url: 'https://ok.example.test' } },
          },
          {
            kind: 'service-link',
            change: {
              op: 'create',
              serviceId: 1,
              link: { url: 'https://bad.example.test', typeId: 999 },
            },
          },
        ],
      },
    });
    expect(failed(rejected)).toBe(true);
    expect(text(rejected)).toContain('items[1] (service-link)');
    expect(f.links()).toEqual(before);
    expect(f.db.prepare('SELECT COUNT(*) AS n FROM service_proposals').get()).toEqual(
      proposalsBefore,
    );
  });

  it('keeps query secrets out of the stored proposal review snapshot', async () => {
    const f = await fixture();
    const response = await f.client.callTool({
      name: 'propose_service_links',
      arguments: {
        op: 'create',
        serviceId: 1,
        link: { url: 'https://docs.example.test', name: 'Docs' },
      },
    });
    expect(failed(response), text(response)).toBe(false);
    const stored = f.db
      .prepare('SELECT diff FROM service_proposals WHERE id=?')
      .get((json(response) as { id: string }).id) as { diff: string };
    expect(stored.diff).not.toContain('synthetic-link-secret');
    expect(stored.diff).toContain('https://cinema.example.test/admin');
    const review = await f.client.callTool({
      name: 'get_proposal',
      arguments: { id: (json(response) as { id: string }).id },
    });
    expect(text(review)).not.toContain('synthetic-link-secret');
  });

  it('requires proposals:create for the tool and for batch items', async () => {
    const f = await fixture(['services:read']);
    const response = await f.client.callTool({
      name: 'propose_service_links',
      arguments: { op: 'create', serviceId: 1, link: { url: 'https://a.example.test' } },
    });
    expect(failed(response)).toBe(true);
    expect(f.db.prepare('SELECT COUNT(*) AS n FROM service_proposals').get()).toEqual({ n: 0 });
  });
});

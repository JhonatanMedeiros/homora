import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { afterEach, describe, expect, it } from 'vitest';
import { createDatabase } from '@homora/db';
import {
  ICON_BATCH_MAX,
  ICON_FILE_MAX_BYTES,
  type IconCandidate,
  type IconFile,
  type IconView,
} from '@homora/shared';
import { createApp } from '../../app.js';
import { createTestSession } from '../../test-support/test-auth.js';
import { zip } from './zip.test-support.js';

const dirs: string[] = [];
afterEach(async () => {
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

const png = (color: string, side = 64) =>
  sharp({ create: { width: side, height: side, channels: 4, background: color } })
    .png()
    .toBuffer();

const svg = (body: string, extra = '') =>
  Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" ${extra}>${body}</svg>`);

const file = (name: string, data: Buffer): IconFile => ({ name, data: data.toString('base64') });

async function setup(assets?: (dir: string) => Promise<string>) {
  const dir = await mkdtemp(join(tmpdir(), 'homora-icons-'));
  dirs.push(dir);
  const assetsPath = assets ? await assets(dir) : join(dir, 'homora.sqlite.assets');
  const database = createDatabase(':memory:');
  const { auth, cookie } = await createTestSession();
  const app = createApp(database.db, 5173, auth, undefined, [], undefined, { assetsPath });
  const headers = { origin: 'http://localhost:5173', cookie };
  const send = (method: 'GET' | 'POST' | 'PUT' | 'DELETE', url: string, payload?: object) =>
    app.inject({ method, url, headers, ...(payload && { payload }) });
  const icons = async () => (await send('GET', '/api/icons')).json<{ icons: IconView[] }>().icons;
  const inspect = async (files: IconFile[]) =>
    (await send('POST', '/api/icons/inspect', { files })).json<{ candidates: IconCandidate[] }>()
      .candidates;
  /** Adds one file under `name` and returns its id. */
  async function add(name: string, data: Buffer, assignTo?: number) {
    const response = await send('POST', '/api/icons', {
      files: [file(`${name}.png`, data)],
      choices: [{ key: '0', name, assignTo }],
    });
    expect(response.statusCode).toBe(200);
    return (await icons()).find((icon) => icon.name === name)!.id;
  }
  async function service(name: string, icon = '') {
    const response = await send('POST', '/api/services', {
      name,
      url: 'http://service.example',
      category: 'Lab',
      icon,
    });
    expect(response.statusCode).toBe(201);
    return response.json<{ id: number }>().id;
  }
  const iconOf = async (id: number) =>
    (await send('GET', '/api/services'))
      .json<{ id: number; icon: string }[]>()
      .find((item) => item.id === id)?.icon;
  return { app, send, headers, assetsPath, icons, inspect, add, service, iconOf };
}

const statuses = (candidates: IconCandidate[]) =>
  candidates.map(({ name, status, reason }) => [name, reason ?? status]);

describe('uploading icons', () => {
  it('stores one static WebP without metadata, named after the file', async () => {
    const { send, icons, add } = await setup();
    const source = await sharp({
      create: { width: 900, height: 450, channels: 3, background: '#102030' },
    })
      .withExif({ IFD0: { Artist: 'someone' } })
      .jpeg()
      .toBuffer();
    const id = await add('Router', source);
    expect(await icons()).toMatchObject([{ id, name: 'Router', width: 256, height: 128 }]);
    expect((await icons())[0]!.tone).toBe('dark');
    const served = await send('GET', `/api/icons/${id}`);
    expect(served.headers['content-type']).toBe('image/webp');
    expect(served.headers['content-security-policy']).toContain("default-src 'none'");
    const meta = await sharp(served.rawPayload).metadata();
    expect([meta.format, meta.exif]).toEqual(['webp', undefined]);
  });

  it('decides the type from the content, not from the file name', async () => {
    const { inspect } = await setup();
    const candidates = await inspect([
      file('fake.png', Buffer.from('not a picture at all')),
      file('page.svg', Buffer.from('<html><body>hello</body></html>')),
      file('broken.png', (await png('#ff0000')).subarray(0, 40)),
      file('photo.svg', await png('#00ff00')),
      file('huge.png', Buffer.alloc(ICON_FILE_MAX_BYTES + 1)),
    ]);
    expect(statuses(candidates)).toEqual([
      ['fake', 'type'],
      ['page', 'type'],
      ['broken', 'invalid'],
      ['photo', 'valid'],
      ['huge', 'too-large'],
    ]);
  });

  it('refuses animated pictures', async () => {
    const { inspect } = await setup();
    const frames = Buffer.alloc(8 * 16 * 3, 120);
    frames.fill(200, 8 * 8 * 3);
    const animated = await sharp(frames, {
      raw: { width: 8, height: 16, channels: 3, pageHeight: 8 },
    })
      .webp({ loop: 0, delay: [100, 100] })
      .toBuffer();
    expect(statuses(await inspect([file('spin.webp', animated)]))).toEqual([['spin', 'animated']]);
  });

  it('turns a plain SVG into a raster and never keeps the markup', async () => {
    const { send, add } = await setup();
    const source = svg(
      '<defs><linearGradient id="g"><stop stop-color="#fff"/></linearGradient></defs>' +
        '<rect width="24" height="24" fill="url(#g)"/><use href="#g"/>',
    );
    const id = await add('Shape', source);
    const served = await send('GET', `/api/icons/${id}`);
    expect(await sharp(served.rawPayload).metadata()).toMatchObject({ format: 'webp', width: 256 });
  });

  it.each([
    ['script', '<script>alert(1)</script>'],
    ['handler', '<rect onload="alert(1)" width="1" height="1"/>'],
    ['external image', '<image href="http://192.0.2.1/x.png"/>'],
    ['local file', '<use href="file:///etc/passwd#a"/>'],
    ['external paint', '<rect fill="url(http://192.0.2.1/a)" width="1" height="1"/>'],
    ['stylesheet import', '<style>@import "http://192.0.2.1/a.css";</style>'],
    ['escaped reference', '<rect style="fill:\\75rl(//192.0.2.1)" width="1" height="1"/>'],
    ['encoded scheme', '<a href="&#106;avascript:alert(1)"><rect width="1" height="1"/></a>'],
    ['embedded html', '<foreignObject><div/></foreignObject>'],
    ['animation', '<rect width="1" height="1"><animate attributeName="x"/></rect>'],
  ])('refuses an SVG with a %s', async (_label, body) => {
    const { inspect } = await setup();
    expect(statuses(await inspect([file('bad.svg', svg(body))]))).toEqual([['bad', 'svg-unsafe']]);
  });

  it('refuses an SVG that declares entities', async () => {
    const { inspect } = await setup();
    const source = Buffer.from(
      '<!DOCTYPE svg [<!ENTITY a SYSTEM "file:///etc/passwd">]><svg xmlns="http://www.w3.org/2000/svg">&a;</svg>',
    );
    expect(statuses(await inspect([file('xxe.svg', source)]))).toEqual([['xxe', 'svg-unsafe']]);
  });
});

describe('icon packs', () => {
  it('previews what is new, repeated, taken or refused before anything is kept', async () => {
    const { inspect, add, icons } = await setup();
    const red = await png('#ff0000');
    await add('Router', red);
    const candidates = await inspect([
      file(
        'pack.zip',
        zip([
          { name: 'same.png', data: red },
          { name: 'blue.png', data: await png('#0000ff'), deflate: true },
          { name: 'network/router.png', data: await png('#00ff00') },
          { name: 'other/blue.png', data: await png('#00ffff') },
          { name: 'notes.txt', data: Buffer.from('readme') },
          { name: '__MACOSX/blue.png', data: Buffer.from('resource fork') },
          { name: '.hidden', data: Buffer.from('x') },
        ]),
      ),
    ]);
    expect(statuses(candidates)).toEqual([
      ['same', 'duplicate'],
      ['blue', 'valid'],
      ['router', 'collision'],
      ['blue', 'collision'],
      ['notes', 'type'],
    ]);
    expect(candidates[0]!.existing).toMatchObject({ name: 'Router' });
    expect(candidates[1]!.preview).toMatch(/^data:image\/webp;base64,/);
    expect(await icons()).toHaveLength(1);
  });

  it('refuses entries that reach outside the pack or hide something', async () => {
    const { inspect } = await setup();
    const data = await png('#123456');
    const candidates = await inspect([
      file(
        'pack.zip',
        zip([
          { name: '../escape.png', data },
          { name: '/etc/absolute.png', data },
          { name: 'C:\\windows.png', data },
          { name: 'link.png', data: Buffer.from('/etc/passwd'), mode: 0o120777 },
          { name: 'secret.png', data, flags: 1 },
          { name: 'inner.zip', data: zip([{ name: 'a.png', data }]) },
          { name: 'disguised.png', data: zip([{ name: 'a.png', data }]) },
          { name: 'bomb.png', data: Buffer.alloc(20 * 1024 * 1024), deflate: true },
        ]),
      ),
    ]);
    expect(candidates.map((item) => item.reason)).toEqual([
      'path',
      'path',
      'path',
      'link',
      'encrypted',
      'nested',
      'nested',
      'too-large',
    ]);
  });

  it('refuses a pack that cannot be read or holds too much', async () => {
    const { send } = await setup();
    const refused = async (data: Buffer) => {
      const response = await send('POST', '/api/icons/inspect', {
        files: [file('pack.zip', data)],
      });
      return [response.statusCode, response.json<{ code: string }>().code];
    };
    const data = await png('#111111');
    expect(await refused(zip([{ name: 'a.png', data }]).subarray(0, 60))).toEqual([
      422,
      'icon-archive-invalid',
    ]);
    const many = Array.from({ length: ICON_BATCH_MAX + 1 }, (_, at) => ({
      name: `${at}.png`,
      data,
    }));
    expect(await refused(zip(many))).toEqual([413, 'icon-batch-too-large']);
    const huge = await send('POST', '/api/icons/inspect', {
      files: [file('a.png', Buffer.alloc(8 * 1024 * 1024))],
    });
    expect([huge.statusCode, huge.json<{ code: string }>().code]).toEqual([
      413,
      'icon-batch-too-large',
    ]);
  });

  it('adds only the chosen files, keeping one copy of repeated content', async () => {
    const { send, icons } = await setup();
    const red = await png('#ff0000');
    const files = [
      file('a.png', red),
      file('a.png', red),
      file('b.png', await png('#0000ff')),
      file('skipped.png', await png('#00ff00')),
    ];
    const response = await send('POST', '/api/icons', {
      files,
      choices: [
        { key: '0', name: 'First' },
        { key: '1', name: 'Again' },
        { key: '2', name: 'Second' },
      ],
    });
    expect(response.statusCode).toBe(200);
    expect((await icons()).map((icon) => icon.name)).toEqual(['First', 'Second']);
  });

  it('adds nothing when one choice cannot be applied', async () => {
    const { send, icons, assetsPath } = await setup();
    const files = [file('a.png', await png('#ff0000')), file('b.png', await png('#0000ff'))];
    const clash = await send('POST', '/api/icons', {
      files,
      choices: [
        { key: '0', name: 'Same' },
        { key: '1', name: 'same' },
      ],
    });
    expect([clash.statusCode, clash.json<{ code: string }>().code]).toEqual([409, 'icon-name']);
    const unknown = await send('POST', '/api/icons', {
      files,
      choices: [
        { key: '0', name: 'Kept' },
        { key: '1', name: 'Other', assignTo: 999 },
      ],
    });
    expect(unknown.statusCode).toBe(404);
    expect(await icons()).toEqual([]);
    await expect(readdir(assetsPath)).rejects.toThrow('ENOENT');
  });

  it('leaves no row behind when the pictures cannot be written', async () => {
    const { send, icons } = await setup(async (dir) => {
      const blocked = join(dir, 'not-a-directory');
      await writeFile(blocked, '');
      return blocked;
    });
    const response = await send('POST', '/api/icons', {
      files: [file('a.png', await png('#ff0000'))],
      choices: [{ key: '0', name: 'A' }],
    });
    expect(response.statusCode).toBe(500);
    expect(await icons()).toEqual([]);
  });
});

describe('icons on cards', () => {
  it('replaces the picture of every card that shares it, under the same id', async () => {
    const { send, add, service, iconOf, icons } = await setup();
    const id = await add('Shared', await png('#ff0000'));
    const first = await service('First', `upload:${id}`);
    const second = await service('Second', `upload:${id}`);
    expect((await icons())[0]!.uses.map((use) => use.name)).toEqual(['First', 'Second']);
    const before = (await send('GET', `/api/icons/${id}`)).headers.etag;
    const response = await send('PUT', `/api/icons/${id}`, {
      file: file('new.png', await png('#0000ff')),
    });
    expect(response.statusCode).toBe(200);
    expect((await send('GET', `/api/icons/${id}`)).headers.etag).not.toBe(before);
    expect([await iconOf(first), await iconOf(second)]).toEqual([`upload:${id}`, `upload:${id}`]);
  });

  it('changes one card by giving it a copy', async () => {
    const { add, service, iconOf, send, icons } = await setup();
    const id = await add('Shared', await png('#ff0000'));
    const first = await service('First', `upload:${id}`);
    const second = await service('Second', `upload:${id}`);
    const response = await send('POST', '/api/icons', {
      files: [file('copy.png', await png('#0000ff'))],
      choices: [{ key: '0', name: 'Shared (Second)', assignTo: second }],
    });
    expect(response.statusCode).toBe(200);
    const copy = (await icons()).find((icon) => icon.name === 'Shared (Second)')!.id;
    expect([await iconOf(first), await iconOf(second)]).toEqual([`upload:${id}`, `upload:${copy}`]);
  });

  it('asks what cards should show before removing an icon they use', async () => {
    const { add, service, iconOf, send, icons, assetsPath } = await setup();
    const id = await add('Old', await png('#ff0000'));
    const card = await service('First', `upload:${id}`);
    const refused = await send('DELETE', `/api/icons/${id}`, {});
    expect([refused.statusCode, refused.json<{ code: string }>().code]).toEqual([
      409,
      'icon-in-use',
    ]);
    const self = await send('DELETE', `/api/icons/${id}`, { replacement: `upload:${id}` });
    expect(self.statusCode).toBe(400);
    const removed = await send('DELETE', `/api/icons/${id}`, { replacement: 'lucide:server' });
    expect(removed.statusCode).toBe(200);
    expect(await iconOf(card)).toBe('lucide:server');
    expect(await icons()).toEqual([]);
    expect(await readdir(assetsPath)).toEqual([]);
    expect((await send('GET', `/api/icons/${id}`)).statusCode).toBe(404);
  });

  it('keeps the other kinds of icon as they were', async () => {
    const { service, iconOf } = await setup();
    for (const icon of ['brand:github', 'lucide:server', '🧪', 'https://example.com/a.png'])
      // oxlint-disable-next-line eslint/no-await-in-loop -- one card at a time
      expect(await iconOf(await service(`Card ${icon}`, icon))).toBe(icon);
  });
});

it('requires a session', async () => {
  const { app } = await setup();
  const response = await app.inject({ method: 'GET', url: '/api/icons' });
  expect(response.statusCode).toBe(401);
});

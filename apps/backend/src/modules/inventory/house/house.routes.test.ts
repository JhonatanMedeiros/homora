/** The floor plan through its routes, on synthetic records only. */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type {
  DeletionImpact,
  House,
  HouseContext,
  HouseFloor,
  HouseRoom,
  ImportResult,
  LocationRemoval,
} from '@homora/contracts';
import { HOUSE_LIMITS } from '@homora/shared';
import { inventoryApp, type InventoryApp } from '../../../test-support/inventory-app.js';

let lab: InventoryApp;
beforeEach(async () => {
  lab = await inventoryApp();
});
afterEach(() => lab.close());

const URL = '/api/inventory/house';
const read = (app = lab) => app.send<House>('GET', URL);
const save = (floors: HouseFloor[], version: number) => lab.call('PUT', URL, { version, floors });
const location = (name: string, app = lab) =>
  app.send<{ uid: string; version: number }>('POST', '/api/inventory/locations', {
    name,
    parentUid: null,
  });
const room = (id: string, more: Partial<HouseRoom> = {}): HouseRoom => ({
  id,
  locationUid: null,
  name: id,
  x: 0,
  y: 0,
  width: 3,
  height: 3,
  ...more,
});
const floor = (uid: string, more: Partial<HouseFloor> = {}): HouseFloor => ({
  uid,
  name: uid,
  rooms: [],
  walls: [],
  accessPoints: [],
  ...more,
});

/** Two floors: a study with an access point beside a living room, and an empty attic. */
async function draw() {
  const study = await location('Study');
  const living = await location('Living room');
  const point = await lab.asset('Ceiling point', 'category-network');
  const floors = [
    floor('ground', {
      name: 'Ground floor',
      rooms: [
        room('a', { locationUid: study.uid, width: 4, height: 3.5 }),
        room('b', { locationUid: living.uid, x: 4, width: 5, height: 3.5 }),
      ],
      walls: [{ a: 'b', b: 'a', material: 'open' }],
      accessPoints: [{ assetUid: point.uid, x: 2, y: 1.75 }],
    }),
    floor('attic', { name: 'Attic' }),
  ];
  const response = await save(floors, 0);
  expect(response.statusCode).toBe(200);
  return { study, living, point, floors, house: response.json() as House };
}

const many = (count: number, make: (index: number) => unknown) =>
  Array.from({ length: count }, (_, index) => make(index));
const file = async (app: InventoryApp) =>
  (await app.call('GET', '/api/config/export?format=json&inventory=true')).body;
const apply = (app: InventoryApp, content: string) =>
  app.send<ImportResult>('POST', '/api/config/import/apply', { content });
/** What the report says about floors; other notices are about records and places. */
const floorNotices = (result: ImportResult) =>
  result.plan.inventory!.notices.filter((entry) => entry.code !== 'reused');

describe('the floor plan', () => {
  it('starts empty, keeps what was drawn and follows a location that is renamed', async () => {
    expect(await read()).toEqual({ version: 0, floors: [] });
    const { study, house } = await draw();
    expect(house.version).toBe(1);
    expect(house.floors.map((item) => item.name)).toEqual(['Ground floor', 'Attic']);
    expect(house.floors[0]!.rooms.map((item) => [item.name, item.width])).toEqual([
      ['Study', 4],
      ['Living room', 5],
    ]);
    expect(house.floors[0]!.walls).toEqual([{ a: 'a', b: 'b', material: 'open' }]);

    await lab.send('PUT', `/api/inventory/locations/${study.uid}`, {
      version: study.version,
      name: 'Office',
      parentUid: null,
    });
    expect((await read()).floors[0]!.rooms[0]!.name).toBe('Office');
  });

  it('does not store a masonry wall, which is what a wall is without a word', async () => {
    const { house } = await draw();
    const floors = structuredClone(house.floors);
    floors[0]!.walls = [{ a: 'a', b: 'b', material: 'masonry' }];
    const saved = (await save(floors, house.version)).json() as House;
    expect(saved.floors[0]!.walls).toEqual([]);
  });

  it('refuses to write over a plan saved in between, and writes nothing then', async () => {
    const { house, floors } = await draw();
    const late = await save([floor('other')], 0);
    expect(late.statusCode).toBe(409);
    expect(late.json()).toMatchObject({ code: 'inventory-conflict' });
    expect(await read()).toEqual(house);
    expect((await save(floors, house.version)).statusCode).toBe(200);
    expect((await read()).version).toBe(2);
  });

  it('refuses plans that break a rule or a limit', async () => {
    const { house, point } = await draw();
    const part = await lab.asset('Spare disk', 'category-disk');
    const broken: unknown[] = [
      [floor('f', { rooms: [room('a'), room('b', { x: 2.5 })] })],
      [floor('f', { rooms: [room('a'), room('a', { x: 3 })] })],
      [floor('f', { rooms: [room('a', { x: 0.3 })] })],
      [floor('f', { rooms: [room('a', { width: 0.5 })] })],
      [floor('f', { rooms: [room('a', { x: 38, width: 3 })] })],
      [floor('f', { rooms: [room('a')], walls: [{ a: 'a', b: 'gone', material: 'open' }] })],
      [floor('f'), floor('f')],
      [
        floor('f', { accessPoints: [{ assetUid: point.uid, x: 1, y: 1 }] }),
        floor('g', { accessPoints: [{ assetUid: point.uid, x: 1, y: 1 }] }),
      ],
      [floor('f', { accessPoints: [{ assetUid: part.uid, x: 1, y: 1 }] })],
      many(HOUSE_LIMITS.floors + 1, (index) => floor(`f${index}`)),
      [
        floor('f', {
          rooms: many(HOUSE_LIMITS.rooms + 1, (index) =>
            room(`r${index}`, { x: (index % 10) * 3, y: Math.floor(index / 10) * 3 }),
          ) as HouseRoom[],
        }),
      ],
    ];
    for (const floors of broken) {
      const response = await lab.call('PUT', URL, { version: house.version, floors });
      expect(response.statusCode).toBe(400);
    }
    expect(await read()).toEqual(house);
  });

  it('keeps a room whose location is removed, and says how many there are', async () => {
    const { study, house } = await draw();
    const removal = await lab.send<LocationRemoval>(
      'GET',
      `/api/inventory/locations/${study.uid}/removal`,
    );
    expect(removal.planRooms).toBe(1);
    await lab.send('POST', `/api/inventory/locations/${study.uid}/delete`, {
      fingerprint: removal.fingerprint,
    });
    const after = await read();
    expect(after.floors[0]!.rooms[0]).toMatchObject({ locationUid: null, name: 'Study', width: 4 });
    // A plan opened before the removal still saves: the room is left without the location.
    const saved = await save(house.floors, after.version);
    expect(saved.statusCode).toBe(200);
    expect((saved.json() as House).floors[0]!.rooms[0]!.locationUid).toBeNull();
  });

  it('keeps the name a location had when it was removed, even against an older copy', async () => {
    const { study, house } = await draw();
    await lab.send('PUT', `/api/inventory/locations/${study.uid}`, {
      version: study.version,
      name: 'Office',
      parentUid: null,
    });
    const removal = await lab.send<LocationRemoval>(
      'GET',
      `/api/inventory/locations/${study.uid}/removal`,
    );
    await lab.send('POST', `/api/inventory/locations/${study.uid}/delete`, {
      fingerprint: removal.fingerprint,
    });
    const after = await read();
    expect(after.floors[0]!.rooms[0]).toMatchObject({ locationUid: null, name: 'Office' });
    // The removal is no edit of the plan: whoever is drawing still saves over the same version.
    expect(after.version).toBe(house.version);
    // This copy was opened before the location was renamed, and still says "Study".
    const saved = (await save(house.floors, house.version)).json() as House;
    expect(saved.floors[0]!.rooms[0]).toMatchObject({ locationUid: null, name: 'Office' });
  });

  it('keeps an archived access point in place without counting it, and drops a deleted one', async () => {
    const { point, house } = await draw();
    const listed = async () =>
      (await lab.send<HouseContext>('GET', `${URL}/context`)).equipment.find(
        (item) => item.uid === point.uid,
      );
    expect((await listed())!.unavailable).toBeNull();

    const archived = await lab.send<{ version: number }>(
      'POST',
      `/api/inventory/assets/${point.uid}/retirement`,
      { version: point.version, mode: 'archive', on: '2026-06-01' },
    );
    expect((await listed())!.unavailable).toBe('archived');
    expect((await read()).floors[0]!.accessPoints).toHaveLength(1);
    await lab.send('POST', `/api/inventory/assets/${point.uid}/restore`, {
      version: archived.version,
      on: '2026-06-02',
      rack: false,
      host: false,
      addresses: [],
    });
    expect((await listed())!.unavailable).toBeNull();

    const impact = await lab.send<DeletionImpact>(
      'GET',
      `/api/inventory/assets/${point.uid}/deletion`,
    );
    expect(impact.floor).toBe('Ground floor');
    await lab.send('POST', `/api/inventory/assets/${point.uid}/delete`, {
      fingerprint: impact.fingerprint,
    });
    expect((await read()).floors[0]!.accessPoints).toEqual([]);
    expect((await save(house.floors, 1)).statusCode).toBe(200);
    expect((await read()).floors[0]!.accessPoints).toEqual([]);
  });

  it('is for the signed-in web alone, and the audit says nothing of what is on it', async () => {
    await draw();
    for (const [method, url] of [
      ['GET', URL],
      ['GET', `${URL}/context`],
      ['PUT', URL],
    ] as const) {
      const anonymous = await lab.app.inject({
        method,
        url,
        headers: { origin: 'http://localhost:5173' },
        ...(method === 'PUT' ? { payload: { version: 0, floors: [] } } : {}),
      });
      expect(anonymous.statusCode).toBe(401);
    }
    const entries = lab.sqlite
      .prepare("SELECT action, detail FROM audit_events WHERE action = 'inventory-house'")
      .all();
    expect(entries).toEqual([{ action: 'inventory-house', detail: 'house' }]);
  });
});

describe('the floor plan in a portable file', () => {
  it('needs its own version only when there is a plan', async () => {
    await lab.asset('NAS');
    expect(JSON.parse(await file(lab))).toMatchObject({ version: 13 });
    expect(JSON.parse(await file(lab)).inventory.house).toBeUndefined();
    await draw();
    const full = JSON.parse(await file(lab));
    expect(full.version).toBe(17);
    expect(full.inventory.house).toHaveLength(2);
    const plain = (await lab.call('GET', '/api/config/export?format=json')).body;
    expect(JSON.parse(plain).version).toBe(9);
    expect(plain).not.toContain('Ground floor');
  });

  it('comes back whole, once, and leaves a plan already here as it was', async () => {
    const { house } = await draw();
    const content = await file(lab);
    const target = await inventoryApp();
    try {
      // The same place under another id is recognised by its name.
      await location('Study', target);
      await target.send('PUT', URL, { version: 0, floors: [floor('own', { name: 'Mine' })] });
      await apply(target, content);
      const held = await read(target);
      expect(held.floors.map((item) => item.name)).toEqual(['Mine', 'Ground floor', 'Attic']);
      expect(held.floors[1]).toEqual({
        ...house.floors[0],
        rooms: house.floors[0]!.rooms.map((item) =>
          Object.assign(item, { locationUid: expect.any(String) as string }),
        ),
      });
      const linked = target.sqlite
        .prepare('SELECT COUNT(*) AS n FROM inventory_house_rooms WHERE location_id IS NOT NULL')
        .get();
      expect(linked).toEqual({ n: 2 });
      await apply(target, content);
      expect(await read(target)).toEqual(held);
    } finally {
      await target.close();
    }
  });

  it('says which access point a floor came without, and nothing of floors that did not', async () => {
    const { point } = await draw();
    const content = await file(lab);
    const target = await inventoryApp();
    try {
      await apply(target, content);
      const { version } = await read(target);
      const mine = floor('own', {
        name: 'Mine',
        accessPoints: [{ assetUid: point.uid, x: 1, y: 1 }],
      });
      await target.send('PUT', URL, { version, floors: [mine] });
      const result = await apply(target, content);
      expect(floorNotices(result)).toEqual([
        { code: 'house-point-skipped', name: 'Ground floor', item: 'Ceiling point' },
      ]);
      const held = await read(target);
      expect(held.floors.map((item) => item.name)).toEqual(['Mine', 'Ground floor', 'Attic']);
      expect(held.floors[1]!.rooms).toHaveLength(2);
      expect(held.floors[1]!.accessPoints).toEqual([]);
    } finally {
      await target.close();
    }
  });

  it('leaves out only the access point that is no equipment or has no record', async () => {
    const part = await lab.asset('Spare disk', 'category-disk');
    const { point } = await draw();
    const edited = JSON.parse(await file(lab));
    edited.inventory.house[0].accessPoints.push(
      { assetUid: part.uid, x: 1, y: 1 },
      { assetUid: 'nobody-has-this-one', x: 2, y: 2 },
    );
    const target = await inventoryApp();
    try {
      const result = await apply(target, JSON.stringify(edited));
      expect(floorNotices(result)).toEqual([
        { code: 'house-point-skipped', name: 'Ground floor', item: 'Spare disk' },
        { code: 'house-point-unknown', name: 'Ground floor' },
      ]);
      const [ground] = (await read(target)).floors;
      expect(ground!.rooms).toHaveLength(2);
      expect(ground!.accessPoints.map((item) => item.assetUid)).toEqual([point.uid]);
    } finally {
      await target.close();
    }
  });

  it('says that a floor over the limit did not come in, once, whatever else it has', async () => {
    const { point } = await draw();
    const content = await file(lab);
    const target = await inventoryApp();
    try {
      await apply(target, content);
      const { version } = await read(target);
      const full = many(HOUSE_LIMITS.floors, (index) => floor(`own${index}`)) as HouseFloor[];
      full[0]!.accessPoints = [{ assetUid: point.uid, x: 1, y: 1 }];
      await target.send('PUT', URL, { version, floors: full });
      const result = await apply(target, content);
      expect(floorNotices(result)).toEqual([
        { code: 'house-floor-limit', name: 'Ground floor' },
        { code: 'house-floor-limit', name: 'Attic' },
      ]);
      expect((await read(target)).floors).toHaveLength(HOUSE_LIMITS.floors);
    } finally {
      await target.close();
    }
  });

  it.each([
    [
      'too many floors',
      (floors: HouseFloor[]) => [...floors, ...(many(7, (i) => floor(`n${i}`)) as HouseFloor[])],
    ],
    [
      'overlapping rooms',
      ([first]: HouseFloor[]) => [floor('o', { rooms: [room('a'), room('b')] }), first!],
    ],
    ['an access point twice', ([first]: HouseFloor[]) => [first!, { ...first!, uid: 'again' }]],
    ['no list at all', () => 'PRIVATE-TEXT' as unknown as HouseFloor[]],
  ])('leaves out a plan with %s and imports the rest', async (_, spoil) => {
    await draw();
    const edited = JSON.parse(await file(lab));
    edited.inventory.house = spoil(edited.inventory.house);
    const target = await inventoryApp();
    try {
      const result = await apply(target, JSON.stringify(edited));
      // Nothing of the file is repeated back: only where the problem is and what it is.
      expect(result.plan.issues).toEqual([
        { path: 'inventory.house', code: 'inventory-house-invalid', severity: 'warning' },
      ]);
      expect(result.plan.inventory!.records.map((item) => item.name)).toContain('Ceiling point');
      const held = target.sqlite.prepare('SELECT COUNT(*) AS n FROM inventory_assets').get();
      expect(held).toEqual({ n: 1 });
      expect((await read(target)).floors).toEqual([]);
    } finally {
      await target.close();
    }
  });
});

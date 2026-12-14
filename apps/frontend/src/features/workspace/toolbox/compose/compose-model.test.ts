import { expect, it } from 'vitest';
import { COMPOSE_MAX_EACH, readCompose } from './compose-model';

const sample = `services:
  web:
    depends_on:
      - db
    networks:
      - front
    volumes:
      - pages:/usr/share/nginx/html
  db:
    networks:
      - front
    volumes:
      - pages:/var/lib/db
networks:
  front: {}
volumes:
  pages: {}
`;

it('reads short and long relationships and leaves private values out', () => {
  const parsed = readCompose(sample);
  if (!parsed.ok) throw new Error(parsed.error);
  expect(parsed.model.services).toEqual([
    { name: 'web', dependsOn: ['db'], networks: ['front'], volumes: ['pages'] },
    { name: 'db', dependsOn: [], networks: ['front'], volumes: ['pages'] },
  ]);
  expect(parsed.model.networks).toEqual(['front']);
  expect(parsed.model.volumes).toEqual(['pages']);
  expect(parsed.model.cycles).toEqual([]);
  const long = readCompose(`services:
  web:
    depends_on:
      db:
        condition: service_healthy
    volumes:
      - type: volume
        source: pages
        target: /data
      - type: bind
        source: /home/user/private
        target: /run
  db: {}
volumes:
  pages: {}
`);
  if (!long.ok) throw new Error(long.error);
  expect(long.model.services[0]).toMatchObject({
    dependsOn: ['db'],
    volumes: ['pages'],
  });
  expect(long.model.notes).toContain('bind');
  const dumped = JSON.stringify(long.model);
  expect(dumped).not.toContain('/home/user/private');
  expect(dumped).not.toContain('service_healthy');
  expect(dumped).not.toContain('/data');
});

it('reports cycles, missing names, isolated services and private text', () => {
  const cycled = readCompose(`services:
  a:
    depends_on: [b]
  b:
    depends_on: [a]
`);
  if (!cycled.ok) throw new Error(cycled.error);
  expect(cycled.model.cycles).toEqual([['a', 'b', 'a']]);
  const missing = readCompose(`services:
  web:
    depends_on: [missing]
    networks: [absent]
`);
  if (!missing.ok) throw new Error(missing.error);
  expect(missing.model.services[0]?.dependsOn).toEqual([]);
  expect(missing.model.unresolved).toEqual([
    { from: 'web', kind: 'service', name: 'missing' },
    { from: 'web', kind: 'network', name: 'absent' },
  ]);
  const alone = readCompose('services:\n  only: {}\n');
  if (!alone.ok) throw new Error(alone.error);
  expect(alone.model.services).toEqual([
    { name: 'only', dependsOn: [], networks: [], volumes: [] },
  ]);
  const hidden = readCompose(`include:
  - secret.yml
services:
  api:
    environment:
      API_TOKEN: synthetic-token-value
    command: print-secret
    volumes:
      - /home/user/private:/data
`);
  if (!hidden.ok) throw new Error(hidden.error);
  const text = JSON.stringify(hidden.model);
  expect(text).not.toContain('synthetic-token-value');
  expect(text).not.toContain('print-secret');
  expect(text).not.toContain('secret.yml');
  expect(text).not.toContain('/home/user/private');
  expect(hidden.model.notes).toContain('include');
  expect(hidden.model.notes).toContain('secrets');
  expect(hidden.model.services.map((service) => service.name)).toEqual(['api']);
});

it('rejects malformed YAML and a graph that is too large', () => {
  expect(readCompose('services:\n\tweb: {}\n')).toMatchObject({
    ok: false,
    error: 'syntax',
    line: 2,
    column: 1,
  });
  expect(readCompose('just a sentence\n')).toMatchObject({ ok: false, error: 'shape' });
  const services = Array.from(
    { length: COMPOSE_MAX_EACH + 1 },
    (_, index) => `  s${index}: {}\n`,
  ).join('');
  expect(readCompose(`services:\n${services}`)).toMatchObject({ ok: false, error: 'graph' });
});

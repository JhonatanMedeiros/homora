import { expect, it } from 'vitest';
import { presetProfile } from './profiles/presets';
import { defaultPrivacy, profileSchema, type TvProfile } from './profiles/profile';
import {
  bindProfile,
  exportProfiles,
  FILE_MAX,
  parseFile,
  refKey,
  unbound,
  type Catalog,
  type TvFile,
} from './transfer';

const profile: TvProfile = profileSchema.parse({
  ...presetProfile('custom', 'Wall'),
  playlist: [
    { id: 'e', kind: 'page', page: { id: 1, name: 'Home' }, enabled: true, seconds: null },
  ],
  privacy: {
    ...defaultPrivacy(),
    mode: 'technical',
    details: ['addresses'],
    pages: [{ id: 1, name: 'Home' }],
    excludedMonitors: [{ id: 2, name: 'Backup' }],
    widgets: [{ id: 9, name: 'Feed' }],
  },
});
/** Here the same ids name other things. */
const catalog: Catalog = {
  page: [
    { id: 1, name: 'Lab' },
    { id: 4, name: 'Home' },
  ],
  group: [],
  monitor: [{ id: 2, name: 'Printer' }],
  widget: [{ id: 9, name: 'Other' }],
};
const read = (installation: string): TvFile => {
  const parsed = parseFile(exportProfiles([profile], installation));
  if (!('file' in parsed)) throw new Error(parsed.error);
  return parsed.file;
};

const error = (text: string) => {
  const parsed = parseFile(text);
  return 'error' in parsed ? parsed.error : null;
};

it('refuses files it does not understand', () => {
  expect(error('nope')).toBe('not-json');
  expect(error('{"kind":"other"}')).toBe('other-file');
  expect(error('{"kind":"homora-tv-profiles","version":2}')).toBe('newer');
  expect(error('{"kind":"homora-tv-profiles","version":1,"profiles":[]}')).toBe('invalid');
  expect(error(' '.repeat(FILE_MAX + 1))).toBe('too-large');
});

it('asks about every reference of another installation, suggesting only namesakes', () => {
  const found = unbound(read('elsewhere'), 'here', catalog);
  expect(found.map((item) => [item.kind, item.name, item.suggestion])).toEqual([
    ['page', 'Home', 4],
    ['monitor', 'Backup', null],
  ]);
});

it('never binds a foreign id, and narrows what it cannot match', () => {
  const file = read('elsewhere');
  const bound = bindProfile(file, file.profiles[0]!, {
    installationId: 'here',
    catalog,
    choices: {},
    keepDetails: false,
  });
  expect(bound.playlist[0]).toMatchObject({ page: { id: 0, name: 'Home' } });
  expect(bound.privacy).toMatchObject({
    mode: 'shared',
    details: [],
    pages: [],
    excludedMonitors: [{ id: 0, name: 'Backup' }],
    widgets: [],
  });
});

it('binds what was chosen, and keeps technical details only when asked', () => {
  const file = read('elsewhere');
  const bound = bindProfile(file, file.profiles[0]!, {
    installationId: 'here',
    catalog,
    choices: { [refKey('page', { id: 1, name: 'Home' })]: 4 },
    keepDetails: true,
  });
  expect(bound.privacy).toMatchObject({
    mode: 'technical',
    details: ['addresses'],
    pages: [{ id: 4, name: 'Home' }],
    widgets: [],
  });
});

it('binds by id within the same installation', () => {
  const file = read('here');
  expect(unbound(file, 'here', catalog).map((item) => item.name)).toEqual([]);
});

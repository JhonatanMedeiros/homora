import { expect, it } from 'vitest';
import { columnPages, fitScale } from '../presentation/fitting';
import { cycleSeconds, settle, START, step } from './playback';
import { duplicateEntry, moveEntry } from './playlist';
import { presetProfile } from '../profiles/presets';
import { projectView } from '../profiles/privacy';
import { defaultPrivacy, profileSchema } from '../profiles/profile';
import { formatCycle } from '../slides/slide-title';
import { resolveSlides } from '../slides/slides';
import { tvSource } from '../test-source';

const ids = ['a', 'b'];
const pages = (id: string) => (id === 'b' ? 3 : 1);

it('walks every subpage before the next screen, both ways', () => {
  let at = step(START, ids, pages, 1);
  expect(at).toEqual({ id: 'b', page: 0 });
  at = step(step(at, ids, pages, 1), ids, pages, 1);
  expect(at).toEqual({ id: 'b', page: 2 });
  expect(step(at, ids, pages, 1)).toEqual({ id: 'a', page: 0 });
  expect(step({ id: 'a', page: 0 }, ids, pages, -1)).toEqual({ id: 'b', page: 2 });
});

it('keeps a valid place when a screen goes away or gets shorter', () => {
  expect(settle({ id: 'gone', page: 1 }, ids, pages)).toEqual({ id: 'a', page: 0 });
  expect(settle({ id: 'b', page: 9 }, ids, pages)).toEqual({ id: 'b', page: 2 });
  expect(settle({ id: 'b', page: 1 }, [], pages)).toEqual(START);
});

it('counts each subpage in the cycle', () => {
  const slides = [
    { id: 'a', seconds: 30 },
    { id: 'b', seconds: 20 },
  ];
  expect(cycleSeconds(slides, pages)).toBe(90);
  expect(formatCycle(90)).toBe('1:30');
});

it('pages by whole columns and shrinks only while readable', () => {
  expect(columnPages(1000, 1000, 24)).toBe(1);
  expect(columnPages(2024, 1000, 24)).toBe(2);
  expect(fitScale(500, 800)).toBe(1);
  expect(fitScale(1000, 800)).toBe(0.8);
  expect(fitScale(2000, 800)).toBeNull();
});

const resolve = (profile = presetProfile('operations', 'Ops'), source = tvSource()) =>
  resolveSlides(profile, {
    view: projectView(source, defaultPrivacy(), { service: String, group: String }, 10_000),
    pageIds: source.pages.map((page) => page.id),
    hasHosts: false,
  });

it('skips screens with nothing behind them and says why', () => {
  const { slides, skipped } = resolve();
  expect(slides.map((slide) => 'screen' in slide.target && slide.target.screen)).toEqual([
    'overview',
    'services',
    'monitoring',
    'maintenance',
  ]);
  expect(skipped.map((item) => item.reason)).toEqual(['no-infrastructure', 'no-infrastructure']);
});

it('reports a page that no longer exists and leaves no slide for it', () => {
  const profile = profileSchema.parse({
    id: 'p',
    name: 'Gone',
    preset: 'custom',
    playlist: [
      { id: 'e', kind: 'page', page: { id: 9, name: 'Old' }, enabled: true, seconds: null },
    ],
  });
  const { slides, skipped } = resolve(profile);
  expect(slides).toEqual([]);
  expect(skipped.map((item) => item.reason)).toEqual(['page-missing']);
});

it('presents one screen only when rotation is off', () => {
  const profile = { ...presetProfile('overview', 'One'), rotate: false };
  const fixed = { ...profile, fixed: profile.playlist[1]!.id };
  expect(resolve(fixed).slides.map((slide) => slide.id)).toEqual([profile.playlist[1]!.id]);
});

it('duplicates and reorders without touching the original profile', () => {
  const profile = presetProfile('custom', 'Mine');
  const [first, second] = profile.playlist.map((entry) => entry.id);
  const copied = duplicateEntry(profile, first!);
  expect(copied.playlist).toHaveLength(3);
  expect(copied.playlist[1]!.id).not.toBe(first);
  expect(moveEntry(profile, second!, 0).playlist.map((entry) => entry.id)).toEqual([second, first]);
  expect(moveEntry(profile, second!, 5)).toBe(profile);
  expect(profile.playlist).toHaveLength(2);
});

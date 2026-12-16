// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { DEFAULT_APPEARANCE, type WallpaperSchedules } from '@homora/shared';
import { resetWallpaperRuntime, scheduledLook } from './wallpaper-runtime';

const images: FakeImage[] = [];
class FakeImage extends EventTarget {
  src = '';
  constructor() {
    super();
    images.push(this);
  }
}

const [night, spare] = ['a'.repeat(32), 'b'.repeat(32)];
const facts = (id: string) => ({
  id,
  average: '#556677',
  width: 64,
  height: 48,
  bytes: 100,
  originalBytes: 100,
});
const choice = (asset: string) => ({ asset, position: 'fill' as const, dim: 80 });
const schedules: WallpaperSchedules = {
  plan: {
    rules: [{ when: { type: 'time', from: '22:00', to: '06:00' }, wallpapers: [choice(night)] }],
    fallback: choice(spare),
    timeZone: 'UTC',
    hemisphere: 'north',
    dayStart: '07:00',
    dayEnd: '19:00',
  },
  assets: [facts(night), facts(spare)],
};

const onChange = vi.fn<() => void>();
const picture = () =>
  scheduledLook(DEFAULT_APPEARANCE, schedules, null, onChange).image?.name.slice(0, 1);
const settle = (asset: string, result: 'load' | 'error') =>
  images.find((image) => image.src.includes(asset))?.dispatchEvent(new Event(result));
const visibility = (state: DocumentVisibilityState) => {
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(state);
  document.dispatchEvent(new Event('visibilitychange'));
};

beforeEach(() => {
  vi.useFakeTimers({ now: Date.parse('2026-03-10T21:58:30Z') });
  vi.stubGlobal('Image', FakeImage);
});
afterEach(() => {
  resetWallpaperRuntime();
  onChange.mockReset();
  images.length = 0;
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it('paints a picture only once it has arrived, and loads the next one ahead', () => {
  expect(picture()).toBeUndefined();
  expect(images.map((image) => image.src)).toEqual([
    `/api/appearance/background/${night}.webp`,
    `/api/appearance/background/${spare}.webp`,
  ]);
  settle(spare, 'load');
  expect(onChange).toHaveBeenCalledTimes(1);
  expect(picture()).toBe('b');
});

it('follows the clock while visible and catches up after being hidden', () => {
  picture();
  settle(spare, 'load');
  settle(night, 'load');
  onChange.mockReset();

  vi.advanceTimersByTime(31_000);
  expect(onChange).toHaveBeenCalledTimes(1);
  expect(picture()).toBe('b');

  visibility('hidden');
  vi.advanceTimersByTime(10 * 60_000);
  expect(onChange).toHaveBeenCalledTimes(1);
  expect(vi.getTimerCount()).toBe(0);

  visibility('visible');
  expect(onChange).toHaveBeenCalledTimes(2);
  expect(picture()).toBe('a');
});

it('uses the fallback when a picture cannot be loaded', () => {
  vi.setSystemTime(Date.parse('2026-03-10T23:00:00Z'));
  picture();
  settle(night, 'error');
  expect(picture()).toBeUndefined();
  settle(spare, 'load');
  expect(picture()).toBe('b');
  settle(spare, 'error');
});

it('leaves a page without a schedule as it is', () => {
  const own = { ...schedules, pages: { 4: null } };
  expect(scheduledLook(DEFAULT_APPEARANCE, own, 4, onChange)).toBe(DEFAULT_APPEARANCE);
  expect(images).toEqual([]);
  expect(vi.getTimerCount()).toBe(0);
});

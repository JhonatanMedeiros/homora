import { expect, it } from 'vitest';
import { presetProfile } from './presets';
import { defaultPrivacy, PRESET_IDS } from './profile';

const contents = (preset: (typeof PRESET_IDS)[number]) =>
  presetProfile(preset, 'x').playlist.map((entry) =>
    entry.kind === 'screen' ? `${entry.screen}:${entry.seconds}` : 'page',
  );

it('ships the approved screens and times', () => {
  expect(contents('operations')).toEqual([
    'overview:30',
    'services:30',
    'infrastructure:20',
    'monitoring:20',
    'map:30',
    'maintenance:15',
  ]);
  expect(contents('overview')).toEqual([
    'overview:30',
    'services:30',
    'incidents:15',
    'maintenance:15',
  ]);
  expect(contents('ambient')).toEqual(['ambient:null']);
  expect(presetProfile('ambient', 'x').rotate).toBe(false);
});

it('starts every preset with the same safe defaults, each as its own copy', () => {
  for (const preset of PRESET_IDS) {
    const first = presetProfile(preset, 'x');
    expect(first).toMatchObject({
      privacy: defaultPrivacy(),
      transition: 'fade',
      overflow: 'paginate',
    });
    first.playlist.length = 0;
    expect(presetProfile(preset, 'x').playlist.length).toBeGreaterThan(0);
  }
});

import { describe, expect, it } from 'vitest';
import { HOUSE_LIMITS, wallSegments } from './house.js';
import {
  estimateDbm,
  estimateFloor,
  HOUSE_SIGNAL_MODEL,
  pathLossDb,
  sampleStep,
} from './house-signal.js';

const room = (id: string, x: number, y: number, width = 4, height = 4) => ({
  id,
  x,
  y,
  width,
  height,
});
const rooms = [room('a', 0, 0), room('b', 4, 0)];
const source = { x: 2, y: 2 };

const at = (material: 'masonry' | 'concrete' | 'open', band: '2.4' | '5' = '5') =>
  estimateDbm({ x: 6, y: 2 }, [source], wallSegments(rooms, [{ a: 'a', b: 'b', material }]), band)!;

describe('path loss', () => {
  it('follows the TGax residential model', () => {
    expect(pathLossDb(1, '2.4')).toBeCloseTo(40.05, 2);
    // 20 dB a decade up to the 5 m breakpoint and 35 dB a decade past it.
    expect(pathLossDb(5, '2.4')).toBeCloseTo(40.05 + 13.98, 2);
    expect(pathLossDb(50, '2.4')).toBeCloseTo(40.05 + 13.98 + 35, 2);
    expect(pathLossDb(1, '5') - pathLossDb(1, '2.4')).toBeCloseTo(20 * Math.log10(5.2 / 2.4), 6);
    expect(pathLossDb(0, '5')).toBe(pathLossDb(1, '5'));
  });

  it('takes the concrete figures of TR 38.901 at the band frequency', () => {
    const { wallLossDb, frequencyGhz } = HOUSE_SIGNAL_MODEL;
    for (const band of ['2.4', '5'] as const)
      expect(wallLossDb.concrete[band]).toBeCloseTo(5 + 4 * frequencyGhz[band], 1);
  });
});

describe('the estimate', () => {
  it('loses what the wall between takes', () => {
    const free = HOUSE_SIGNAL_MODEL.txDbm - pathLossDb(4, '5');
    expect(at('open')).toBeCloseTo(free, 6);
    expect(at('masonry')).toBeCloseTo(free - 14.6, 6);
    expect(at('concrete')).toBeCloseTo(free - 25.8, 6);
    expect(at('masonry', '2.4')).toBeGreaterThan(at('masonry', '5'));
  });

  it('takes the strongest access point, whichever comes first', () => {
    const segments = wallSegments(rooms, []);
    const near = { x: 6, y: 2 };
    const point = { x: 6.5, y: 2 };
    const alone = estimateDbm(point, [near], segments, '5')!;
    expect(estimateDbm(point, [source, near], segments, '5')).toBe(alone);
    expect(estimateDbm(point, [near, source], segments, '5')).toBe(alone);
    expect(estimateDbm(point, [], segments, '5')).toBeNull();
  });

  it('counts one wall through a junction of two', () => {
    const stacked = [room('a', 0, 0), room('b', 4, 0, 4, 2), room('c', 4, 2, 4, 2)];
    // Straight along y = 2, where the walls of b and of c meet the one of a.
    const value = estimateDbm({ x: 6, y: 2 }, [source], wallSegments(stacked, []), '5')!;
    expect(value).toBeCloseTo(HOUSE_SIGNAL_MODEL.txDbm - pathLossDb(4, '5') - 14.6, 6);
  });

  it('gives each room a grid of samples and their mean, and nothing without a source', () => {
    expect(estimateFloor(rooms, [], [], '5')).toEqual([]);
    const [near, far] = estimateFloor(rooms, [], [source], '5');
    expect(near).toMatchObject({ id: 'a', columns: 16, rows: 16 });
    expect(near!.values).toHaveLength(256);
    expect(near!.average).toBeGreaterThan(far!.average);
  });

  it('samples a large floor more coarsely', () => {
    expect(sampleStep(rooms)).toBe(0.25);
    expect(sampleStep([room('a', 0, 0, 40, 40)])).toBeCloseTo(Math.sqrt(1600 / 6000), 6);
  });

  it('stays quick on a floor at the limits', () => {
    // 40 rooms of 5 by 8 m fill the 40 by 40 m plan; 16 access points.
    const full = Array.from({ length: HOUSE_LIMITS.rooms }, (_, index) =>
      room(`r${index}`, (index % 8) * 5, Math.floor(index / 8) * 8, 5, 8),
    );
    const sources = Array.from({ length: HOUSE_LIMITS.accessPoints }, (_, index) => ({
      x: (index % 4) * 10 + 2,
      y: Math.floor(index / 4) * 10 + 2,
    }));
    const started = performance.now();
    const estimates = estimateFloor(full, [], sources, '5');
    const took = performance.now() - started;
    console.info(`house estimate at the limits: ${took.toFixed(0)} ms`);
    expect(estimates).toHaveLength(HOUSE_LIMITS.rooms);
    const samples = estimates.reduce((sum, estimate) => sum + estimate.values.length, 0);
    expect(samples).toBeLessThanOrEqual(6500);
  });
});

import { definePresentation, type WidgetStat } from '../../frontend.js';
import { parseSummary, type Camera } from './contracts.js';

const MAX_CAMERA_ROWS = 8;
const MAX_LABEL_ROWS = 3;
/** A card line truncates its end, so a long name would push the value out of sight. */
const MAX_NAME = 18;
const order = { offline: 0, unknown: 1, online: 2, disabled: 3 } as const;

const short = (name: string) => (name.length > MAX_NAME ? `${name.slice(0, MAX_NAME - 1)}…` : name);

export function createFrigatePresentation(t: (key: string) => string) {
  const describe = (camera: Camera) => {
    if (camera.state !== 'online') return t(`frigate.${camera.state}`);
    const fps = `${Math.round(camera.fps ?? 0)} FPS`;
    return camera.quality ? `${fps} · ${t(`frigate.quality.${camera.quality}`)}` : fps;
  };
  return definePresentation({
    placeholderCount: 4,
    stats(value): WidgetStat[] | null {
      const data = parseSummary(value);
      if (!data) return null;
      const { counts, events } = data;
      const more = events.truncated ? '+' : '';
      const stats: WidgetStat[] = [
        {
          field: 'camerasOnline',
          label: t('frigate.camerasOnline'),
          value: `${counts.online}/${data.cameras.length - counts.disabled}`,
        },
        { field: 'events', label: t('frigate.events'), value: `${events.total}${more}` },
      ];
      for (const { label, count } of events.labels.slice(0, MAX_LABEL_ROWS))
        stats.push({ field: 'eventTypes', label, value: `${count}${more}` });
      for (const key of ['reconnects', 'stalls'] as const) {
        const sum = data.cameras.reduce((total, camera) => total + (camera[key] ?? 0), 0);
        if (sum > 0) stats.push({ field: key, label: t(`frigate.${key}`), value: String(sum) });
      }
      // Problems first, so that a long list cuts healthy and disabled cameras.
      for (const camera of [...data.cameras]
        .sort((a, b) => order[a.state] - order[b.state])
        .slice(0, MAX_CAMERA_ROWS))
        stats.push({ field: 'cameras', label: short(camera.name), value: describe(camera) });
      return stats;
    },
  });
}

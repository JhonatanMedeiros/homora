import { definePresentation, type WidgetStat } from '../../frontend.js';

type Key =
  | 'stat.node'
  | 'stat.nodeUnavailable'
  | 'stat.vms'
  | 'stat.lxc'
  | 'stat.cpu'
  | 'stat.memory'
  | 'stat.disk';

const count = (v: unknown): v is number =>
  typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;
const group = (v: unknown): v is { running: number; total: number } =>
  !!v &&
  typeof v === 'object' &&
  count((v as Record<string, unknown>).running) &&
  count((v as Record<string, unknown>).total);
const share = (v: unknown): v is number | null =>
  v === null || (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 100);

export function createProxmoxPresentation(t: (key: Key) => string) {
  function stats(value: unknown): WidgetStat[] | null {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
    const data = value as Record<string, unknown>;
    // A selected node that is missing or offline: say so, never show the cluster totals.
    if (data.unavailable === true)
      return [{ field: 'notice', label: t('stat.node'), value: t('stat.nodeUnavailable') }];
    if (!group(data.vms) || !group(data.containers) || !share(data.cpu) || !share(data.memory))
      return null;
    // Responses from older versions lacked disk metric; treat as absent.
    const disk = data.disk === undefined ? null : data.disk;
    if (!share(disk)) return null;
    const figures: WidgetStat[] = [
      { field: 'vms', label: t('stat.vms'), value: `${data.vms.running} / ${data.vms.total}` },
      {
        field: 'lxc',
        label: t('stat.lxc'),
        value: `${data.containers.running} / ${data.containers.total}`,
      },
    ];
    if (data.cpu !== null)
      figures.push({ field: 'cpu', id: 'cpu', label: t('stat.cpu'), value: `${data.cpu}%` });
    if (data.memory !== null)
      figures.push({
        field: 'memory',
        id: 'memory',
        label: t('stat.memory'),
        value: `${data.memory}%`,
      });
    if (disk !== null)
      figures.push({ field: 'disk', id: 'disk', label: t('stat.disk'), value: `${disk}%` });
    return figures;
  }

  return definePresentation({ stats, placeholderCount: 5 });
}

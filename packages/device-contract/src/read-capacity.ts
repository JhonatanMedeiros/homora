import { DEVICE_CAPACITY_LIMIT, type DeviceCapacity, type DeviceCapacityItem } from './capacity.js';
import { isObject } from './read-fields.js';

function readItem(value: unknown): DeviceCapacityItem | undefined {
  if (
    !isObject(value) ||
    typeof value.id !== 'string' ||
    !/^[0-9a-f-]{36}$/iu.test(value.id) ||
    typeof value.name !== 'string' ||
    value.name.length > 128 ||
    (value.metric !== 'cpu' && value.metric !== 'memory' && value.metric !== 'disk') ||
    (value.freshness !== 'fresh' &&
      value.freshness !== 'stale' &&
      value.freshness !== 'unavailable') ||
    (value.severity !== null &&
      value.severity !== 'normal' &&
      value.severity !== 'attention' &&
      value.severity !== 'critical') ||
    (value.maintenance !== undefined &&
      value.maintenance !== 'active' &&
      value.maintenance !== 'missing') ||
    !(
      value.percent === null ||
      (typeof value.percent === 'number' && Number.isFinite(value.percent) && value.percent >= 0)
    ) ||
    !(
      value.observedAt === null ||
      (typeof value.observedAt === 'string' && Number.isFinite(Date.parse(value.observedAt)))
    )
  )
    return undefined;

  return {
    id: value.id,
    name: value.name,
    metric: value.metric,
    freshness: value.freshness,
    severity: value.severity,
    ...(value.maintenance === 'active' || value.maintenance === 'missing'
      ? { maintenance: value.maintenance }
      : {}),
    percent: value.percent,
    observedAt: value.observedAt,
  };
}

export function readCapacity(value: unknown): DeviceCapacity | undefined {
  if (
    !isObject(value) ||
    !Array.isArray(value.items) ||
    typeof value.truncated !== 'boolean' ||
    value.items.length > DEVICE_CAPACITY_LIMIT
  )
    return undefined;
  const items: DeviceCapacityItem[] = [];
  for (const valueItem of value.items) {
    const item = readItem(valueItem);
    if (!item) return undefined;
    items.push(item);
  }
  return { items, truncated: value.truncated };
}

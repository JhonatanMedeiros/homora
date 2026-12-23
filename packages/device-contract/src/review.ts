const ID = /^[a-f0-9]{32}$/;
const VERSION = /^[a-f0-9]{64}$/;
const FIELDS = new Set([
  'name',
  'url',
  'category',
  'description',
  'icon',
  'position',
  'allowPrivate',
  'checkInsecure',
  'openTarget',
  'checkType',
  'expectedStatus',
  'checkPath',
  'checkUrl',
  'checkMatch',
  'checkInterval',
  'alias',
]);
type Value = string | number | boolean | null;
export type ReviewService = Record<string, Value | Record<string, unknown> | unknown[]>;
export type ReviewChange =
  | { op: 'create'; service: ReviewService; page?: string }
  | { op: 'update'; id: number; service: ReviewService }
  | { op: 'delete'; id: number };
export type PhoneReview = {
  id: string;
  author: string;
  expiresAt: number;
  before: ReviewService | null;
  change: ReviewChange;
  version: string;
};
export type PendingReview = {
  id: string;
  author: string;
  expiresAt: number;
  supported: boolean;
  state: 'pending' | 'stale' | 'unknown';
};
export type PendingPage = { items: PendingReview[]; next: string | null };

const object = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const exact = (value: Record<string, unknown>, keys: readonly string[]) =>
  Object.keys(value).every((key) => keys.includes(key));
const validId = (value: unknown): value is string => typeof value === 'string' && ID.test(value);
const validNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value > 0;

function service(value: unknown, before: boolean): ReviewService | null {
  if (!object(value)) return null;
  if (
    Object.keys(value).some(
      (key) =>
        !FIELDS.has(key) && !(before && ['id', 'host', 'hostExternal', 'links'].includes(key)),
    )
  )
    return null;
  if (
    typeof value.name !== 'string' ||
    typeof value.url !== 'string' ||
    typeof value.category !== 'string'
  )
    return null;
  if (before && !validNumber(value.id)) return null;
  for (const [key, item] of Object.entries(value)) {
    if (before && key === 'host') {
      if (
        item !== null &&
        (!object(item) ||
          !exact(item, ['connectionId', 'node', 'vmid', 'type']) ||
          !validNumber(item.connectionId) ||
          typeof item.node !== 'string' ||
          !validNumber(item.vmid) ||
          (item.type !== 'qemu' && item.type !== 'lxc'))
      )
        return null;
      continue;
    }
    if (before && key === 'links') {
      if (!Array.isArray(item) || item.length > 10) return null;
      for (const link of item) {
        if (
          !object(link) ||
          !exact(link, ['id', 'url', 'name', 'openTarget', 'type']) ||
          !validNumber(link.id) ||
          typeof link.url !== 'string' ||
          typeof link.name !== 'string' ||
          (link.openTarget !== null &&
            link.openTarget !== 'same-tab' &&
            link.openTarget !== 'new-tab')
        )
          return null;
        if (
          link.type !== null &&
          (!object(link.type) ||
            !exact(link.type, ['id', 'name', 'color']) ||
            !validNumber(link.type.id) ||
            typeof link.type.name !== 'string' ||
            typeof link.type.color !== 'string')
        )
          return null;
      }
      continue;
    }
    if (before && key === 'hostExternal') {
      if (typeof item !== 'boolean') return null;
      continue;
    }
    if (
      item !== null &&
      typeof item !== 'string' &&
      typeof item !== 'boolean' &&
      !(typeof item === 'number' && Number.isFinite(item))
    )
      return null;
    if (
      ['name', 'url', 'category', 'description', 'icon'].includes(key) &&
      typeof item !== 'string'
    )
      return null;
    if (
      ['alias', 'checkPath', 'checkUrl', 'checkMatch'].includes(key) &&
      item !== null &&
      typeof item !== 'string'
    )
      return null;
    if (
      ['position', 'id'].includes(key) &&
      !(typeof item === 'number' && Number.isSafeInteger(item))
    )
      return null;
    if (
      key === 'checkInterval' &&
      item !== null &&
      !(typeof item === 'number' && Number.isSafeInteger(item))
    )
      return null;
    if (
      ['allowPrivate', 'checkInsecure'].includes(key) &&
      typeof item !== 'boolean' &&
      !(before && (item === 0 || item === 1))
    )
      return null;
    if (
      key === 'expectedStatus' &&
      item !== null &&
      typeof item !== 'string' &&
      typeof item !== 'number'
    )
      return null;
    if (
      key === 'checkType' &&
      ![
        'http',
        'tcp',
        'ping',
        'dns',
        'tls',
        'keyword',
        'json',
        'postgres',
        'mysql',
        'redis',
      ].includes(String(item))
    )
      return null;
    if (key === 'openTarget' && item !== 'same-tab' && item !== 'new-tab') return null;
  }
  return value as ReviewService;
}

/** Unknown fields and operations fail closed: the person must use the web to review them. */
export function parsePhoneReview(value: unknown): PhoneReview | null {
  if (
    !object(value) ||
    !exact(value, ['id', 'author', 'expiresAt', 'before', 'change', 'version']) ||
    !validId(value.id) ||
    typeof value.author !== 'string' ||
    !validNumber(value.expiresAt) ||
    typeof value.version !== 'string' ||
    !VERSION.test(value.version) ||
    !object(value.change)
  )
    return null;
  const before = value.before === null ? null : service(value.before, true);
  if (value.before !== null && before === null) return null;
  const change = value.change;
  let parsed: ReviewChange;
  if (
    change.op === 'delete' &&
    exact(change, ['op', 'id']) &&
    validNumber(change.id) &&
    before &&
    before.id === change.id
  )
    parsed = { op: 'delete', id: change.id };
  else if (
    change.op === 'update' &&
    exact(change, ['op', 'id', 'service']) &&
    validNumber(change.id) &&
    before &&
    before.id === change.id
  ) {
    const updated = service(change.service, false);
    if (!updated) return null;
    parsed = { op: 'update', id: change.id, service: updated };
  } else if (
    change.op === 'create' &&
    exact(change, ['op', 'service', 'page']) &&
    before === null &&
    (change.page === undefined || typeof change.page === 'string')
  ) {
    const created = service(change.service, false);
    if (!created) return null;
    parsed = {
      op: 'create',
      service: created,
      ...(typeof change.page === 'string' ? { page: change.page } : {}),
    };
  } else return null;
  return {
    id: value.id,
    author: value.author,
    expiresAt: value.expiresAt,
    before,
    change: parsed,
    version: value.version,
  };
}

export function parsePendingReviews(value: unknown): PendingPage | null {
  if (
    !object(value) ||
    !exact(value, ['items', 'next']) ||
    !Array.isArray(value.items) ||
    value.items.length > 50 ||
    !(value.next === null || validId(value.next))
  )
    return null;
  const items: PendingReview[] = [];
  for (const item of value.items) {
    if (
      !object(item) ||
      !exact(item, ['id', 'author', 'expiresAt', 'supported', 'state']) ||
      !validId(item.id) ||
      typeof item.author !== 'string' ||
      !validNumber(item.expiresAt) ||
      typeof item.supported !== 'boolean' ||
      (item.state !== 'pending' && item.state !== 'stale' && item.state !== 'unknown')
    )
      return null;
    items.push({
      id: item.id,
      author: item.author,
      expiresAt: item.expiresAt,
      supported: item.supported,
      state: item.state,
    });
  }
  if (new Set(items.map((item) => item.id)).size !== items.length) return null;
  return { items, next: value.next };
}

import { formatDateTime, t, type MessageKey } from '@/i18n';
import { managedTitle, type Diff } from './identities/index';
import { MaintenanceReview } from '@/features/monitoring/maintenance-review';
import { RunbookProposalReview } from './runbook-proposal-review';
import { InventoryProposalReview } from './inventory-proposal-review';

const labels: Record<string, MessageKey> = {
  op: 'managed.op',
  id: 'managed.id',
  name: 'field.name',
  names: 'managed.names',
  category: 'field.category',
  ids: 'managed.ids',
  targetCategory: 'managed.targetCategory',
  sourceIds: 'managed.sourceIds',
  targetIds: 'managed.targetIds',
  integrationId: 'managed.integrationId',
  integration_id: 'managed.integrationId',
  serviceId: 'managed.serviceId',
  pageId: 'managed.pageId',
  moveTo: 'managed.moveTo',
  probe: 'managed.probe',
  address: 'managed.address',
  tags: 'managed.tags',
  incidentId: 'managed.incidentId',
  muteMinutes: 'managed.muteMinutes',
  resourceUuid: 'managed.resourceUuid',
  resourceType: 'managed.resourceType',
  pinned: 'managed.pinned',
  order: 'managed.order',
  startsAt: 'managed.startsAt',
  endsAt: 'managed.endsAt',
  note: 'managed.note',
  service_id: 'managed.serviceId',
  type: 'managed.type',
  url: 'field.url',
  entityId: 'managed.entityId',
  username: 'managed.username',
  slug: 'managed.slug',
  groups: 'managed.groups',
  services: 'managed.services',
  widgets: 'managed.widgets',
  connections: 'managed.connections',
  position: 'field.position',
  columns: 'managed.columns',
  host: 'managed.host',
  strength: 'managed.strength',
  evidence: 'managed.evidence',
  connectionId: 'managed.connectionId',
  node: 'hosts.node',
  vmid: 'managed.vmid',
  host_connection_id: 'managed.connectionId',
  host_node: 'hosts.node',
  host_vmid: 'managed.vmid',
  host_type: 'managed.type',
  failureThreshold: 'managed.failureThreshold',
  recoveryThreshold: 'managed.recoveryThreshold',
  degradedLatencyMs: 'managed.degradedLatencyMs',
  dependsOnId: 'managed.dependsOnId',
  config: 'managed.config',
  settings: 'managed.settings',
  layout: 'managed.layout',
  revision: 'managed.revision',
  desktop: 'managed.desktop',
  phone: 'managed.phone',
  widgetId: 'managed.widgetId',
  width: 'managed.width',
  height: 'managed.height',
  color: 'managed.color',
  linkTypes: 'managed.linkTypes',
  allowPrivate: 'field.allowPrivate',
};
const operations: Record<string, MessageKey> = {
  create: 'managed.create',
  rename: 'managed.rename',
  delete: 'managed.delete',
  cancel: 'managed.cancel',
  reorder: 'managed.reorder',
  move: 'managed.move',
  'page-create': 'managed.pageCreate',
  'page-delete': 'managed.pageDelete',
  link: 'managed.link',
  unlink: 'managed.unlink',
  pin: 'managed.pin',
  unpin: 'managed.unpin',
  ack: 'managed.ack',
  clear: 'managed.clear',
  'assign-group': 'managed.assignGroup',
  'set-columns': 'managed.setColumns',
  update: 'managed.update',
};
function valueIdentity(value: unknown) {
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean')
    return `${typeof value}:${String(value)}`;
  if (value === null || value === undefined) return String(value);
  try {
    return JSON.stringify(value) ?? 'empty';
  } catch {
    return 'unserializable';
  }
}

/** Repeated values stay distinct without using their position as the identity. */
function keyedValues(value: readonly unknown[]) {
  const seen = new Map<string, number>();
  return value.map((item) => {
    const base = valueIdentity(item);
    const count = (seen.get(base) ?? 0) + 1;
    seen.set(base, count);
    return { item, key: count === 1 ? base : `${base}#${count}` };
  });
}

function Value({ value, field }: { value: unknown; field?: string }) {
  if (value === null || value === undefined) return <span>{t('proposal.empty')}</span>;
  if (Array.isArray(value))
    return value.length > 0 ? (
      <ol className="flex list-decimal flex-col gap-2 pl-6">
        {keyedValues(value).map(({ item, key }) => (
          <li key={key}>
            <Value value={item} />
          </li>
        ))}
      </ol>
    ) : (
      <span>{t('proposal.empty')}</span>
    );
  if (typeof value === 'object')
    return (
      <dl className="flex flex-col gap-2">
        {Object.entries(value).map(([key, item]) => (
          <div key={key} className="flex flex-col gap-1">
            <dt className="text-sm font-semibold">{labels[key] ? t(labels[key]) : key}</dt>
            <dd className="break-words">
              <Value value={item} field={key} />
            </dd>
          </div>
        ))}
      </dl>
    );
  if (field === 'strength' && (value === 'strong' || value === 'medium'))
    return <span>{t(`hosts.strength.${value}`)}</span>;
  if ((field === 'startsAt' || field === 'endsAt') && typeof value === 'number')
    return <span>{formatDateTime(value)}</span>;
  if (field === 'op' && typeof value === 'string' && operations[value])
    return <span>{t(operations[value])}</span>;
  return <span>{String(value)}</span>;
}
/** Spells out the effect — private → public — and what anonymous visitors would see. */
function PublicVisibilityNote({ diff }: { diff: Diff }) {
  const next = (diff.change?.change as { isPublic?: boolean } | undefined)?.isPublic === true;
  const before = diff.before as { monitor?: { name?: string; isPublic?: number | boolean } | null };
  const current = Boolean(before?.monitor?.isPublic);
  return (
    <div className="flex flex-col gap-1 rounded-md border p-3">
      <p className="font-semibold">
        {before?.monitor?.name ? `${before.monitor.name}: ` : ''}
        {t(current ? 'managed.visibility.public' : 'managed.visibility.private')}
        {' → '}
        {t(next ? 'managed.visibility.public' : 'managed.visibility.private')}
      </p>
      {next && <p>{t('managed.visibility.exposure')}</p>}
    </div>
  );
}
/** Kinds whose text or records are spelled out by their own review. */
const OWN_REVIEWS = { runbook: RunbookProposalReview, inventory: InventoryProposalReview };

export function ManagedProposalChange({ diff }: { diff: Diff }) {
  const kind = diff.change?.kind;
  if (kind !== 'runbook' && kind !== 'inventory') return <SettingsChange diff={diff} />;
  const Review = OWN_REVIEWS[kind];
  return (
    <div className="flex flex-col gap-3">
      <p className="font-label text-lg font-semibold">{t(managedTitle(kind))}</p>
      <Review diff={diff} />
    </div>
  );
}
function SettingsChange({ diff }: { diff: Diff }) {
  const kind = diff.change?.kind;
  const maintenance =
    kind === 'maintenance' && diff.change?.change && typeof diff.change.change === 'object'
      ? (diff.change.change as {
          serviceId?: unknown;
          startsAt?: unknown;
          endsAt?: unknown;
          op?: unknown;
          id?: unknown;
        })
      : null;
  const title = managedTitle(kind);
  const publishes =
    (kind === 'incident-update' || kind === 'incident-report') &&
    (diff.change?.change as { isPublic?: unknown } | undefined)?.isPublic === true;
  const widensReach =
    kind === 'service-defaults' &&
    (diff.change?.change as { allowPrivate?: unknown } | undefined)?.allowPrivate === true;
  return (
    <div className="flex flex-col gap-3">
      <p className="font-label text-lg font-semibold">{t(title)}</p>
      {kind === 'connection-setup' && <p>{t('proposal.managed.connectionNote')}</p>}
      {kind === 'host-link' && <p>{t('managed.hostNote')}</p>}
      {kind === 'maintenance' && <p>{t('managed.maintenanceNote')}</p>}
      {maintenance &&
        Number.isSafeInteger(maintenance.serviceId) &&
        Number(maintenance.serviceId) > 0 && (
          <MaintenanceReview
            serviceId={Number(maintenance.serviceId)}
            startsAt={typeof maintenance.startsAt === 'number' ? maintenance.startsAt : undefined}
            endsAt={typeof maintenance.endsAt === 'number' ? maintenance.endsAt : undefined}
            excludeId={
              maintenance.op === 'cancel' && typeof maintenance.id === 'number'
                ? maintenance.id
                : undefined
            }
          />
        )}
      {kind === 'public-visibility' && <PublicVisibilityNote diff={diff} />}
      {diff.revertOf && <p>{t('managed.revertNote', { id: diff.revertOf })}</p>}
      {kind === 'incident-update' && !publishes && <p>{t('proposal.managed.incidentNote')}</p>}
      {kind === 'incident-report' && <p>{t('managed.incidentReportNote')}</p>}
      {publishes && (
        <p className="rounded-md border p-3 font-semibold">{t('managed.publishNote')}</p>
      )}
      {kind === 'widget-config' && <p>{t('managed.widgetConfigNote')}</p>}
      {widensReach && (
        <p className="rounded-md border p-3 font-semibold">{t('managed.privateDefaultNote')}</p>
      )}
      {diff.before !== null && diff.before !== undefined && (
        <section className="flex flex-col gap-2">
          <p className="font-semibold">{t('proposal.before')}</p>
          <div className="rounded-md bg-muted p-3">
            <Value value={diff.before} />
          </div>
        </section>
      )}
      <section className="flex flex-col gap-2">
        <p className="font-semibold">{t('proposal.managed.details')}</p>
        <div className="rounded-md border p-3">
          <Value value={diff.change?.change} />
        </div>
      </section>
    </div>
  );
}

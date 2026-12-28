import type {
  AuthStatus,
  Connection,
  Health,
  IntegrationWidget,
  NotificationChannel,
  ProposalSummary,
  ServiceGroup,
} from '@homora/contracts';
import type {
  EvidenceFact,
  ImportPlan,
  Incident,
  Probe,
  ResourceLink,
  Service,
} from '@homora/shared';

/**
 * Complete API answers for tests. The client parses every answer by its contract, so a test double
 * has to answer what the contract declares; these fill the fields a test does not care about.
 */
export const authStatus = (fields: Partial<AuthStatus> = {}): AuthStatus => ({
  configured: true,
  authenticated: true,
  passkey: { origins: ['http://localhost:3000'] },
  oidc: { enabled: false },
  ...fields,
});

export const notificationChannel = (
  fields: Pick<NotificationChannel, 'id' | 'name' | 'type'> & Partial<NotificationChannel>,
): NotificationChannel => ({
  locale: 'en',
  enabled: true,
  allowPrivate: false,
  includeUrl: false,
  lastSentAt: null,
  lastError: null,
  failures: 0,
  ...fields,
});

export const connection = (
  fields: Pick<Connection, 'id' | 'type' | 'name'> & Partial<Connection>,
): Connection => ({
  url: 'https://service.example',
  allowPrivate: false,
  hasSecret: true,
  hasCa: false,
  lastTest: null,
  ...fields,
});

export const integrationWidget = (
  fields: Pick<IntegrationWidget, 'id' | 'integrationId' | 'name'> & Partial<IntegrationWidget>,
): IntegrationWidget => ({ type: 'generic', serviceId: null, hiddenFields: [], ...fields });

export const healthStatus = (fields: Partial<Health> = {}): Health => ({
  status: 'ok',
  version: '0.1.0',
  commit: null,
  releaseTag: null,
  schemaVersion: 1,
  database: 'ok',
  monitor: { status: 'running', lastCycleAgeSeconds: 1 },
  ...fields,
});

/** An import plan; the summary counts default to zero. */
export const importPlan = (
  fields: Partial<Omit<ImportPlan, 'summary'>> & { summary?: Partial<ImportPlan['summary']> } = {},
): ImportPlan => ({
  groups: [],
  pages: [],
  services: [],
  widgets: [],
  issues: [],
  ...fields,
  summary: {
    newGroups: 0,
    newPages: 0,
    newServices: 0,
    newWidgets: 0,
    duplicates: 0,
    errors: 0,
    warnings: 0,
    ...fields.summary,
  },
});

/** A pending proposal; `diff` is the change of its kind, as stored. */
export const proposalSummary = (
  fields: Pick<ProposalSummary, 'id' | 'expiresAt'> & Partial<ProposalSummary>,
): ProposalSummary => ({ diff: '{}', state: 'pending', author: 'agent-1', ...fields });

/** A card; the fields a test does not name are those of a plain new card. */
export const service = (fields: Pick<Service, 'id' | 'name'> & Partial<Service>): Service => ({
  url: 'https://service.example',
  category: 'Apps',
  description: '',
  ...fields,
});

export const serviceGroup = (
  fields: Pick<ServiceGroup, 'id' | 'name'> & Partial<ServiceGroup>,
): ServiceGroup => ({ position: 0, ...fields });

export const resourceLink = (
  fields: Pick<ResourceLink, 'serviceId' | 'integrationId' | 'resourceUuid'> &
    Partial<ResourceLink>,
): ResourceLink => ({
  id: 1,
  resourceType: 'application',
  seenName: 'Resource',
  seenUrl: null,
  ...fields,
});

/** A fact the monitor recorded, as the evidence of a summary or an investigation cites it. */
export const evidenceFact = (
  fields: Pick<EvidenceFact, 'id' | 'subject' | 'observedAt'> & Partial<EvidenceFact>,
): EvidenceFact => ({
  version: 1,
  kind: 'fact',
  confidence: 'confirmed',
  source: 'monitor-incident',
  evaluatedAt: fields.observedAt,
  summary: 'event',
  freshness: 'historical',
  link: null,
  attributes: {},
  ...fields,
});

/** An automatic incident; open unless `endedAt` is given. */
export const incident = (
  fields: Pick<Incident, 'id' | 'serviceId' | 'startedAt'> & Partial<Incident>,
): Incident => ({
  endedAt: null,
  reason: 'no-response',
  httpStatus: null,
  failedChecks: 1,
  origin: 'automatic',
  ...fields,
});

/** A probe the monitor runs itself, with the default check options. */
export const probe = (fields: Pick<Probe, 'id' | 'name'> & Partial<Probe>): Probe => ({
  address: 'https://probe.example',
  checkType: 'http',
  checkInterval: null,
  expectedStatus: null,
  checkMatch: null,
  allowPrivate: false,
  isPublic: false,
  connectivityReference: false,
  agent: null,
  ...fields,
});

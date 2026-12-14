import type {
  Appearance,
  Availability,
  Dependency,
  Incident,
  IncidentUpdate,
  LinkTypeUsage,
  Maintenance,
  MonitorSettings,
  Probe,
  ResourceLink,
  Service,
  ServiceStatus,
  StatusReason,
  StoredSummaryLayout,
} from '@homora/shared';
import type {
  AccountProfile,
  ActivityEvent,
  AgentIdentity,
  Acknowledgement,
  Connection,
  Heartbeat,
  HeartbeatHistoryItem,
  IntegrationWidget,
  PageView,
  PageWidget,
  ProposalSummary,
  ServiceGroup,
} from '@homora/contracts';

export const SCENARIO_IDS = [
  'home-starter',
  'media-server',
  'advanced-homelab',
  'incident-simulation',
  'monitoring',
  'empty-dashboard',
] as const;

export type ScenarioId = (typeof SCENARIO_IDS)[number];

/** Maximum observations retained per service to bound browser memory and storage. */
export const MAX_OBSERVATIONS_PER_SERVICE = 180;

export type SimulatedObservation = {
  observedAt: number;
  status: Availability;
  reason?: StatusReason;
  httpStatus?: number | null;
  latencyMs?: number | null;
};

export type SimulatedConnectionReading = {
  /** 'ok' returns data; 'unavailable' returns a simulated connection error; 'empty' returns empty payload. */
  state: 'ok' | 'empty' | 'unavailable';
  data: unknown;
  checkedAt?: string;
  errorCode?: string;
};

export type SimulatedInboxItem = {
  id: number;
  kind: 'incident-opened' | 'incident-recovered' | 'proposal-auto-applied';
  title: string;
  body: string;
  serviceId: number | null;
  probe: boolean;
  proposalId: string | null;
  createdAt: number;
  readAt: number | null;
};

export type SimulatedCapacitySeries = {
  id: string;
  sourceKind: 'agent' | 'integration-host';
  sourceId: string;
  resourceKey: string;
  resourceName: string;
  metric: 'cpu' | 'memory' | 'disk';
  unit: 'fraction' | 'bytes';
  intervalMs: number;
  freshness: 'fresh' | 'stale' | 'unavailable';
  lastAttemptAt: number | null;
  severity: 'normal' | 'attention' | 'critical' | null;
  last: { observedAt: number; receivedAt: number; used: number; total: number } | null;
  policy: null;
  ruleEnabled: boolean;
  maintenanceServiceId: number | null;
  maintenanceStatus: 'unconfigured' | 'inactive' | 'active' | 'missing';
};

export type ScenarioState = {
  id: ScenarioId;
  profile: AccountProfile;
  appearance: Appearance;
  allowPrivateDefault: boolean;
  pages: PageView[];
  groups: ServiceGroup[];
  services: Service[];
  statuses: Record<number, ServiceStatus>;
  observations: Record<number, SimulatedObservation[]>;
  monitorSettings: Record<number, MonitorSettings>;
  incidents: Incident[];
  incidentUpdates: Record<number, IncidentUpdate[]>;
  maintenance: Maintenance[];
  probes: Probe[];
  heartbeats: Heartbeat[];
  heartbeatHistory: Record<number, HeartbeatHistoryItem[]>;
  acknowledgements: Record<number, Acknowledgement>;
  tags: Record<number, string[]>;
  linkTypes: LinkTypeUsage[];
  dependencies: Dependency[];
  resourceLinks: ResourceLink[];
  connections: Connection[];
  connectionReadings: Record<number, SimulatedConnectionReading>;
  hostGuests: Record<number, SimulatedConnectionReading>;
  resourceInventories: Record<number, SimulatedConnectionReading>;
  integrationWidgets: IntegrationWidget[];
  pageWidgets: PageWidget[];
  summaryLayouts: StoredSummaryLayout[];
  agents: AgentIdentity[];
  proposals: ProposalSummary[];
  proposalTtlMinutes: number;
  activityEvents: ActivityEvent[];
  inboxItems: SimulatedInboxItem[];
  capacitySeries: SimulatedCapacitySeries[];
  nextId: number;
};

export type ScenarioBuilder = (now: number) => ScenarioState;

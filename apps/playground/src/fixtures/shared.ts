import {
  DEFAULT_APPEARANCE,
  ONBOARDING_STEPS,
  type LinkTypeUsage,
  type OnboardingState,
} from '@homora/shared';
import { integrationDefinitions } from '@homora/integrations';
import { summaryWidgetTypes } from '@homora/widgets/summary';
import type { AccountProfile, PageView, PageWidget } from '@homora/contracts';
import type { ScenarioId, ScenarioState } from '../types';

export const PLAYGROUND_PROFILE: AccountProfile = {
  name: 'Alex Rivera',
  email: 'alex@homelab.example',
  twoFactorEnabled: false,
};

export const PLAYGROUND_ONBOARDING: OnboardingState = {
  dismissed: true,
  steps: ONBOARDING_STEPS.map((step) => ({
    id: step.id,
    level: step.level,
    done: true,
    skipped: false,
  })),
};

export function defaultLinkTypes(baseId: number): LinkTypeUsage[] {
  return [
    { id: baseId + 1, name: 'LAN', color: 'green', uses: 0 },
    { id: baseId + 2, name: 'Admin', color: 'ember', uses: 0 },
    { id: baseId + 3, name: 'Docs', color: 'blue', uses: 0 },
  ];
}

/** Builds the default built-in Summary widgets for a page so Summary renders natively. */
export function buildSummaryPageWidgets(pageId: number, startWidgetId: number): PageWidget[] {
  return summaryWidgetTypes.map((type, index) => ({
    id: startWidgetId + index,
    pageId,
    type,
    name: '',
    config: {},
    connectionId: null,
    position: index,
    version: 1,
    size: 'normal',
  }));
}

/** Browser-safe integration catalog derived from the shared manifest definitions. */
export function buildIntegrationCatalog() {
  return integrationDefinitions.map((def) => {
    const entry: {
      type: string;
      label: string;
      capabilities: string[];
      kind: 'manifest' | 'code';
      mark?: string;
      brandIcon?: string;
      fields: typeof def.fields;
      display: typeof def.display;
    } = {
      type: def.type,
      label: def.label,
      capabilities: [...def.capabilities],
      kind: def.kind,
      fields: def.fields,
      display: def.display,
    };
    if (def.mark) entry.mark = def.mark;
    if (def.brandIcon) entry.brandIcon = def.brandIcon;
    return entry;
  });
}

export function createEmptyScenarioBase(id: ScenarioId, baseId: number): ScenarioState {
  return {
    id,
    profile: { ...PLAYGROUND_PROFILE },
    appearance: { ...DEFAULT_APPEARANCE },
    allowPrivateDefault: true,
    pages: [],
    groups: [],
    services: [],
    statuses: {},
    observations: {},
    monitorSettings: {},
    incidents: [],
    incidentUpdates: {},
    maintenance: [],
    probes: [],
    heartbeats: [],
    heartbeatHistory: {},
    acknowledgements: {},
    tags: {},
    linkTypes: defaultLinkTypes(baseId + 80),
    dependencies: [],
    resourceLinks: [],
    connections: [],
    connectionReadings: {},
    hostGuests: {},
    resourceInventories: {},
    integrationWidgets: [],
    pageWidgets: [],
    summaryLayouts: [],
    agents: [],
    proposals: [],
    proposalTtlMinutes: 15,
    activityEvents: [],
    inboxItems: [],
    capacitySeries: [],
    nextId: baseId + 500,
  };
}

/** Recomputes `groups` and `widgets` counts on each PageView from the current state. */
export function recomputePageCounts(state: ScenarioState): PageView[] {
  const firstPageId = state.pages[0]?.id ?? null;
  return state.pages.map((page) => {
    const groupsCount = state.groups.filter(
      (group) => (group.pageId ?? firstPageId) === page.id,
    ).length;
    const widgetsCount = state.pageWidgets.filter((widget) => widget.pageId === page.id).length;
    return { ...page, groups: groupsCount, widgets: widgetsCount };
  });
}

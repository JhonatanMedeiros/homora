import { useState, type ReactNode } from 'react';
export { handleServiceLaunch } from '@/lib/runtime-mode';
import { useInRouterContext } from 'react-router';
import type { MonitorSettings, Service } from '@homora/shared';
import { describeStatus } from '@/lib/status-text';
import { type ServiceStatus } from '@/lib/services';

export type HostMapServicePanelProps = {
  service: Service;
  status?: ServiceStatus;
  blocked: boolean;
  runsOn: string;
  page?: string;
  impact: string;
  /** When the open incident began; the alert block says how long the service has been down. */
  downSince?: number | null;
  /** Dependencies from the outermost one down to this service; empty when none are recorded. */
  chain: { id: number; name: string }[];
  /** Best guess for a service with no host, with the evidence behind it. */
  suggestion?: {
    guest: string;
    strong: boolean;
    ambiguous: boolean;
    evidence: string[];
  };
  /** True when the service is marked as not running on a guest. */
  external: boolean;
  dependsOnList: { id: number; name: string }[];
  usedByList: { id: number; name: string }[];
  impactServices: { id: number; name: string }[];
  canEdit: boolean;
  onSelect: (id: number) => void;
  onAddDependency: () => void;
  onRemoveDependency: (id: number) => void;
  onOpenCard: () => void;
  onChangeHost: () => void;
  onLinkSuggestion: () => void;
  onDismissSuggestion: () => void;
  onMarkExternal: (external: boolean) => void;
  hostEditor: ReactNode;
  /** Alert settings used to describe a slow answer. The chart and tags are composed by Home. */
  monitor?: Pick<MonitorSettings, 'degradedLatencyMs'>;
  /** Uptime, widgets and tags. The map does not import those features. */
  extras?: ReactNode;
};

/** The state and actions of HostMapServicePanel. */
export function useHostMapServicePanel({
  service,
  status,
  blocked,
  runsOn,
  page,
  impact,
  downSince,
  chain,
  suggestion,
  external,
  dependsOnList,
  usedByList,
  impactServices,
  canEdit,
  onSelect,
  onAddDependency,
  onRemoveDependency,
  onOpenCard,
  onChangeHost,
  onLinkSuggestion,
  onDismissSuggestion,
  onMarkExternal,
  hostEditor,
  monitor,
  extras,
}: HostMapServicePanelProps) {
  const view = describeStatus(status, blocked, {
    monitor,
    checkType: service.checkType,
    downSince,
  });
  const troubled = view.state === 'unavailable' || view.state === 'degraded';
  const [editingHost, setEditingHost] = useState(false);
  // Kept while following dependencies from one service to the next.
  const [tab, setTab] = useState('overview');
  const inRouter = useInRouterContext();
  const label = 'text-xs font-medium text-muted-foreground';

  return {
    service,
    blocked,
    runsOn,
    page,
    impact,
    chain,
    suggestion,
    external,
    dependsOnList,
    usedByList,
    impactServices,
    canEdit,
    onSelect,
    onAddDependency,
    onRemoveDependency,
    onOpenCard,
    onChangeHost,
    onLinkSuggestion,
    onDismissSuggestion,
    onMarkExternal,
    hostEditor,
    extras,
    view,
    troubled,
    editingHost,
    setEditingHost,
    tab,
    setTab,
    inRouter,
    label,
  };
}

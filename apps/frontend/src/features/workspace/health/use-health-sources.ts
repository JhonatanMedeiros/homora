import { useState } from 'react';
import type { UptimeRange } from '@homora/shared';
import { useNow } from '@/hooks/use-now';
import { useStatusOverview } from '@/hooks/use-status-overview';
import { activeWindows, useMaintenance } from '@/features/monitoring/maintenance/index';
import { useProbeList } from '@/features/monitoring/probes/use-probes';
import { useUptime } from '@/features/monitoring/uptime/index';
import { useAcknowledgements } from '../use-acknowledgements';

/** Everything the server says about health, beyond the services and their statuses. */
export function useHealthSources(range: UptimeRange) {
  const uptime = useUptime(range);
  const probeList = useProbeList();
  const [overviewVersion, setOverviewVersion] = useState(0);
  const overview = useStatusOverview(overviewVersion);
  const maintenance = useMaintenance();
  const clock = useNow();
  const attention = useAcknowledgements();
  return {
    uptime,
    probeList,
    overview,
    /** Reloads the overview after alert settings change. */
    reloadOverview: () => setOverviewVersion((version) => version + 1),
    maintenance,
    clock,
    attention,
    inMaintenance: activeWindows(maintenance.windows, clock),
  };
}

export type HealthSources = ReturnType<typeof useHealthSources>;

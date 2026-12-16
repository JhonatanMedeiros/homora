import { useState } from 'react';
import type { Heartbeat, HeartbeatInput } from '@homora/contracts';
import type { HeartbeatAction } from './heartbeat-row';
import { useHeartbeatMutations } from './use-heartbeat-mutations';
import { useHeartbeatFocus } from './use-heartbeat-focus';
export { refreshHeartbeats } from './use-heartbeat-mutations';

export function useHeartbeatsController() {
  const [editing, setEditing] = useState<{
    draft: Heartbeat | null;
    preset?: HeartbeatInput;
  } | null>(null);
  const [history, setHistory] = useState<Heartbeat | null>(null);
  const [maintenance, setMaintenance] = useState<Heartbeat | null>(null);
  const [incidents, setIncidents] = useState<Heartbeat | null>(null);
  const mutations = useHeartbeatMutations();
  const focus = useHeartbeatFocus();
  function action(kind: HeartbeatAction, heartbeat: Heartbeat) {
    if (kind !== 'toggle') focus.remember();
    if (kind === 'edit') setEditing({ draft: heartbeat });
    else if (kind === 'events') setHistory(heartbeat);
    else if (kind === 'incidents') setIncidents(heartbeat);
    else if (kind === 'maintenance') setMaintenance(heartbeat);
    else if (kind === 'toggle') void mutations.toggle(heartbeat);
    else mutations.setConfirm({ kind, heartbeat });
  }
  return {
    editing,
    setEditing,
    history,
    setHistory,
    maintenance,
    setMaintenance,
    incidents,
    setIncidents,
    ...mutations,
    focus,
    action,
  };
}

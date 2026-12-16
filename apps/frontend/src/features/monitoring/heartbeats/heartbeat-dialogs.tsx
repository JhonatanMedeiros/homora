import { MaintenanceDialog } from '@/features/monitoring/maintenance/index';
import { MonitorIncidentsDialog } from '@/features/monitoring/incidents/index';
import { HeartbeatDialog } from './heartbeat-dialog';
import { HeartbeatConfirmDialog } from './heartbeat-confirm-dialog';
import { HeartbeatHistoryDialog } from './heartbeat-history-dialog';
import { HeartbeatTokenDialog } from './heartbeat-token-dialog';
import { refreshHeartbeats, type useHeartbeatsController } from './use-heartbeats-controller';

type Controller = ReturnType<typeof useHeartbeatsController>;
export function HeartbeatDialogs({ controller }: { controller: Controller }) {
  return (
    <>
      <HeartbeatDialog
        open={controller.editing !== null}
        draft={controller.editing?.draft ?? null}
        preset={controller.editing?.preset}
        onClose={() => controller.setEditing(null)}
        onSave={controller.save}
        onCloseAutoFocus={controller.focus.restore}
      />
      <HeartbeatTokenDialog
        token={controller.secret?.token ?? null}
        id={controller.secret?.id ?? null}
        onCloseAutoFocus={controller.focus.restore}
        onClose={() => controller.setSecret(null)}
      />
      <HeartbeatHistoryDialog
        heartbeat={controller.history}
        onCloseAutoFocus={controller.focus.restore}
        onClose={() => controller.setHistory(null)}
      />
      <MonitorIncidentsDialog
        monitor={controller.incidents}
        onCloseAutoFocus={controller.focus.restore}
        onClose={() => controller.setIncidents(null)}
      />
      {controller.maintenance && (
        <MaintenanceDialog
          open
          onCloseAutoFocus={controller.focus.restore}
          serviceId={controller.maintenance.id}
          serviceName={controller.maintenance.name}
          onOpenChange={(open) => !open && controller.setMaintenance(null)}
          onScheduled={() => void refreshHeartbeats()}
        />
      )}
      <HeartbeatConfirmDialog controller={controller} />
    </>
  );
}

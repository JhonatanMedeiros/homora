import { IncidentInvestigationDialog } from '@/features/monitoring/investigation/incident-investigation-dialog';
import { IncidentTimelineDialog } from '@/features/monitoring/incidents/incident-timeline-dialog';
import { ReportIncidentDialog } from '@/features/monitoring/incidents/report-incident-dialog';
import { MaintenanceDialog } from '@/features/monitoring/maintenance-dialog';
import type { Service } from '@homora/shared';

import type { ServiceDetailView } from './service-detail-model';

/** Reporting an incident, scheduling maintenance, and an incident's investigation and updates. */
export function DetailDialogs({
  screen,
  services,
}: {
  screen: ServiceDetailView;
  services: Service[];
}) {
  const { id, service, scheduling, setScheduling, setMaintenanceVersion, reporting } = screen;
  const { setReporting, reloadIncidents, investigationId, setInvestigationId, timelineId } = screen;
  const { setTimelineId, incidents } = screen;
  return (
    <>
      <ReportIncidentDialog
        open={reporting}
        serviceId={id}
        serviceName={service.name}
        onOpenChange={setReporting}
        onReported={reloadIncidents}
      />
      {scheduling && (
        <MaintenanceDialog
          open
          serviceId={id}
          serviceName={service.name}
          services={services}
          onOpenChange={setScheduling}
          onScheduled={() => setMaintenanceVersion((value) => value + 1)}
        />
      )}
      <IncidentInvestigationDialog
        incidentId={investigationId}
        onClose={() => setInvestigationId(null)}
      />
      <IncidentTimelineDialog
        serviceId={id}
        incident={incidents?.find((item) => item.id === timelineId) ?? null}
        onClose={() => setTimelineId(null)}
        onChanged={reloadIncidents}
      />
    </>
  );
}

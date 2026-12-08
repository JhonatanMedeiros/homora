import { useState } from 'react';
import { Button } from '@homora/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@homora/ui/dialog';
import { Skeleton } from '@homora/ui/skeleton';
import { t } from '@/i18n';
import { IncidentTimelineDialog } from './incident-timeline-dialog';
import { useMonitorIncidents } from './incident-updates-model';
import { MonitorIncidentList } from './monitor-incident-list';
import { ReportIncidentDialog } from './report-incident-dialog';

const LIMIT = 20;

function MonitorIncidentsContent({ monitorId, name }: { monitorId: number; name: string }) {
  const [version, setVersion] = useState(0);
  const state = useMonitorIncidents(monitorId, LIMIT, version);
  const [reporting, setReporting] = useState(false);
  const [openId, setOpenId] = useState<number | null>(null);
  const incidents = state && 'incidents' in state ? state.incidents : [];
  const reload = () => setVersion((value) => value + 1);
  return (
    <>
      <DialogHeader>
        <DialogTitle>{t('detail.incidents.title')}</DialogTitle>
        <DialogDescription>{name}</DialogDescription>
      </DialogHeader>
      <Button variant="outline" className="self-start" onClick={() => setReporting(true)}>
        {t('incident.report.action')}
      </Button>
      {!state && <Skeleton className="h-24 w-full" />}
      {state && 'failed' in state && (
        <p className="text-muted-foreground">{t('incidents.error')}</p>
      )}
      {state && 'incidents' in state && (
        <MonitorIncidentList incidents={state.incidents} readAt={state.readAt} onOpen={setOpenId} />
      )}
      <ReportIncidentDialog
        open={reporting}
        serviceId={monitorId}
        serviceName={name}
        onOpenChange={setReporting}
        onReported={reload}
      />
      <IncidentTimelineDialog
        serviceId={monitorId}
        incident={incidents.find((item) => item.id === openId) ?? null}
        onClose={() => setOpenId(null)}
        onChanged={reload}
      />
    </>
  );
}

/**
 * The incidents of a monitor without a detail page (a probe): list, report and update them. It
 * stays mounted so that closing it returns focus to the button that opened it.
 */
export function MonitorIncidentsDialog({
  monitor,
  onClose,
  onCloseAutoFocus,
}: {
  monitor: { id: number; name: string } | null;
  onClose: () => void;
  onCloseAutoFocus?: (event: Event) => void;
}) {
  return (
    <Dialog open={monitor !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent onCloseAutoFocus={onCloseAutoFocus} className="max-h-[90dvh] overflow-y-auto">
        {monitor && (
          <MonitorIncidentsContent key={monitor.id} monitorId={monitor.id} name={monitor.name} />
        )}
      </DialogContent>
    </Dialog>
  );
}

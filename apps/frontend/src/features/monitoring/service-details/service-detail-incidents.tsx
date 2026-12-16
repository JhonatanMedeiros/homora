import { Badge } from '@homora/ui/badge';
import { Button } from '@homora/ui/button';
import { Skeleton } from '@homora/ui/skeleton';
import { Table, TableBody, TableHead, TableHeader, TableRow } from '@homora/ui/table';
import { t } from '@/i18n/index';
import { Panel } from '@/features/monitoring/service-details/detail-parts';
import { INITIAL_INCIDENTS } from '@/features/monitoring/service-details/detail-format';

import { type ServiceDetailView } from './service-detail-model';
import { IncidentRow } from './service-detail-incident-row';

/** The columns of the incident table. */
function IncidentsHeader() {
  return (
    <TableHeader>
      <TableRow>
        <TableHead>{t('detail.incidents.start')}</TableHead>
        <TableHead className="max-sm:hidden">{t('detail.incidents.end')}</TableHead>
        <TableHead>{t('detail.incidents.duration')}</TableHead>
        <TableHead>{t('detail.incidents.reason')}</TableHead>
        <TableHead>{t('detail.incidents.state')}</TableHead>
        <TableHead>
          <span className="sr-only">{t('investigation.open')}</span>
        </TableHead>
      </TableRow>
    </TableHeader>
  );
}

/** The incidents of the service, newest first. */
export function DetailIncidents({ screen }: { screen: ServiceDetailView }) {
  const { allIncidents, setAllIncidents, detail, incidents, shown, openIncidents } = screen;
  return (
    <Panel
      title={t('detail.incidents.title')}
      actions={
        openIncidents > 0 ? (
          <Badge variant="destructive">
            {t('detail.incidents.ongoing', { count: openIncidents })}
          </Badge>
        ) : undefined
      }
    >
      {!incidents && !detail.incidentsFailed && <Skeleton className="h-28 w-full" />}
      {detail.incidentsFailed && !incidents && (
        <p className="text-muted-foreground">{t('incidents.error')}</p>
      )}
      {incidents && incidents.length === 0 && (
        <p className="text-muted-foreground">{t('incidents.none')}</p>
      )}
      {shown && shown.length > 0 && (
        <>
          <Table>
            <IncidentsHeader />
            <TableBody>
              {shown.map((item) => (
                <IncidentRow key={item.id} item={item} screen={screen} />
              ))}
            </TableBody>
          </Table>
          {!allIncidents && incidents && incidents.length > INITIAL_INCIDENTS && (
            <Button
              variant="outline"
              size="sm"
              className="self-start"
              onClick={() => setAllIncidents(true)}
            >
              {t('detail.incidents.more')}
            </Button>
          )}
        </>
      )}
    </Panel>
  );
}

import { inventoryLifecycle, type Asset, type AssetHistory } from '@homora/contracts';
import { EmptyNote } from '@/components/empty-note';
import { api } from '@/lib/api-client';
import { t } from '@/i18n/index';
import { ConfirmDialog } from '../confirm-dialog';
import { formatDay } from '../labels';
import { RecordIntervention, ScheduleReview } from './maintenance-actions';
import { PartyName } from './parts-section';
import { Section } from '../section';
import { useInventoryAction } from '../use-inventory';

function RemoveRecord({ id, summary }: { id: number; summary: string }) {
  const remove = useInventoryAction(
    () => api.request(inventoryLifecycle.removeMaintenance, { params: { id } }),
    { success: t('inventory.saved') },
  );
  return (
    <ConfirmDialog
      trigger={t('inventory.delete')}
      triggerLabel={t('inventory.maintenance.removeNamed', { name: summary })}
      title={t('inventory.maintenance.removeNamed', { name: summary })}
      description={t('inventory.maintenance.removeHint')}
      confirm={t('inventory.delete')}
      destructive
      action={{ ...remove, mutate: (done) => remove.mutate(null, { onSuccess: done }) }}
    />
  );
}

export function MaintenanceSection({ asset, history }: { asset: Asset; history: AssetHistory }) {
  return (
    <Section
      title={t('inventory.maintenance.title')}
      actions={
        asset.archived ? undefined : (
          <>
            <RecordIntervention asset={asset} history={history} />
            <ScheduleReview asset={asset} />
          </>
        )
      }
    >
      <p className="text-sm">
        {asset.nextReview
          ? t('inventory.maintenance.next', { date: formatDay(asset.nextReview) })
          : t('inventory.maintenance.unscheduled')}
      </p>
      {history.maintenance.length === 0 ? (
        <EmptyNote>{t('inventory.maintenance.empty')}</EmptyNote>
      ) : null}
      <ul className="flex flex-col divide-y">
        {history.maintenance.map((record) => (
          <li key={record.id} className="flex flex-col gap-1 py-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="min-w-0 break-words">
                <span className="text-muted-foreground">{formatDay(record.performedOn)}</span>{' '}
                {record.summary}
              </p>
              <RemoveRecord id={record.id} summary={record.summary} />
            </div>
            {record.details ? (
              <p className="text-sm break-words whitespace-pre-wrap">{record.details}</p>
            ) : null}
            {record.parts.length > 0 ? (
              <p className="flex flex-wrap gap-x-2 text-sm">
                {t('inventory.maintenance.parts')}
                {record.parts.map((part) =>
                  part.uid ? <PartyName key={part.uid} party={part} /> : null,
                )}
                <span>
                  {record.parts
                    .filter((part) => !part.uid)
                    .map((part) => part.name)
                    .join(', ')}
                </span>
              </p>
            ) : null}
          </li>
        ))}
      </ul>
    </Section>
  );
}

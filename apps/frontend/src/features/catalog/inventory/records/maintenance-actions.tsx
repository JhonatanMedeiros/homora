import { inventoryLifecycle, type Asset, type AssetHistory } from '@homora/contracts';
import { api } from '@/lib/api-client';
import { t } from '@/i18n/index';
import { FormDialog } from '../form-dialog';
import { localToday } from '../labels';

/** Parts that are or were inside, which are what an intervention usually replaces. */
function partsSeen(asset: Asset, history: AssetHistory) {
  const found = new Map<string, string>();
  for (const stay of history.installations)
    if (stay.host.uid === asset.uid && stay.component.uid)
      found.set(stay.component.uid, stay.component.name);
  return [...found];
}

export function RecordIntervention({ asset, history }: { asset: Asset; history: AssetHistory }) {
  const parts = partsSeen(asset, history);
  return (
    <FormDialog
      trigger={t('inventory.maintenance.add')}
      title={t('inventory.maintenance.add')}
      success={t('inventory.saved')}
      fields={[
        {
          name: 'performedOn',
          label: t('inventory.maintenance.on'),
          type: 'date',
          required: true,
        },
        {
          name: 'summary',
          label: t('inventory.maintenance.summary'),
          required: true,
          maxLength: 120,
        },
        {
          name: 'details',
          label: t('inventory.maintenance.details'),
          type: 'textarea',
          maxLength: 4000,
        },
        ...parts.map(([uid, name]) => ({
          name: `part:${uid}`,
          label: t('inventory.maintenance.replaced', { name }),
          type: 'checkbox' as const,
        })),
        {
          name: 'otherParts',
          label: t('inventory.maintenance.otherParts'),
          type: 'textarea',
          hint: t('inventory.maintenance.otherPartsHint'),
        },
        {
          name: 'nextReview',
          label: t('inventory.nextReview'),
          type: 'date',
          hint: t('inventory.maintenance.nextHint'),
        },
      ]}
      initial={{ performedOn: localToday(), nextReview: asset.nextReview ?? '' }}
      submit={(values) =>
        api.request(inventoryLifecycle.addMaintenance, {
          params: { uid: asset.uid },
          body: {
            performedOn: values.performedOn!,
            summary: values.summary!,
            details: values.details ?? '',
            nextReview: values.nextReview || null,
            partUids: parts.map(([uid]) => uid).filter((uid) => values[`part:${uid}`] === 'true'),
            otherParts: (values.otherParts ?? '')
              .split('\n')
              .map((line) => line.trim())
              .filter(Boolean),
          },
        })
      }
    />
  );
}

export function ScheduleReview({ asset }: { asset: Asset }) {
  return (
    <FormDialog
      trigger={t('inventory.maintenance.schedule')}
      title={t('inventory.maintenance.schedule')}
      description={t('inventory.maintenance.scheduleHint')}
      success={t('inventory.saved')}
      fields={[{ name: 'nextReview', label: t('inventory.nextReview'), type: 'date' }]}
      initial={{ nextReview: asset.nextReview ?? '' }}
      submit={(values) =>
        api.request(inventoryLifecycle.review, {
          params: { uid: asset.uid },
          body: { version: asset.version, nextReview: values.nextReview || null },
        })
      }
    />
  );
}

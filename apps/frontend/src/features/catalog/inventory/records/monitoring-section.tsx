import { inventoryMonitorRoutes, type Asset, type AssetMonitor } from '@homora/contracts';
import { Link } from 'react-router';
import { EmptyNote } from '@/components/empty-note';
import { api } from '@/lib/api-client';
import { useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n/index';
import { StatusLine } from '../availability';
import { FormDialog } from '../form-dialog';
import { Loaded, Section } from '../section';
import { TOUCH_LINK } from '../link-class';

function EditLinks({ asset, linked }: { asset: Asset; linked: readonly AssetMonitor[] }) {
  const all = useApiQuery(inventoryMonitorRoutes.choices).data?.monitors ?? [];
  const name = (item: (typeof all)[number]) =>
    `${item.name} (${t(`inventory.monitors.kind.${item.kind}`)})`;
  return (
    <FormDialog
      trigger={t('inventory.monitors.edit')}
      title={t('inventory.monitors.edit')}
      description={t('inventory.monitors.editHint')}
      success={t('inventory.saved')}
      fields={[
        {
          name: 'primary',
          label: t('inventory.monitors.primary'),
          type: 'select',
          options: [
            { value: '', label: t('inventory.none') },
            ...all.map((item) => ({ value: String(item.id), label: name(item) })),
          ],
        },
        ...all.map((item) => ({
          name: `monitor:${item.id}`,
          label: name(item),
          type: 'checkbox' as const,
        })),
      ]}
      initial={Object.fromEntries([
        ['primary', String(linked.find((item) => item.primary)?.monitorId ?? '')],
        ...linked.map((item) => [`monitor:${item.monitorId}`, 'true']),
      ])}
      submit={(values) =>
        api.request(inventoryMonitorRoutes.setLinks, {
          params: { uid: asset.uid },
          body: {
            version: asset.version,
            // The indicator is linked too, whether or not its box is ticked.
            links: all
              .filter(
                (item) =>
                  values[`monitor:${item.id}`] === 'true' || values.primary === String(item.id),
              )
              .map((item) => ({
                monitorId: item.id,
                primary: values.primary === String(item.id),
              })),
          },
        })
      }
    />
  );
}

export function MonitoringSection({ asset }: { asset: Asset }) {
  const query = useApiQuery(
    inventoryMonitorRoutes.links,
    { params: { uid: asset.uid } },
    { refetchInterval: 30_000 },
  );
  return (
    <Loaded query={query}>
      {({ monitors }) => (
        <Section
          title={t('inventory.monitors.title')}
          actions={asset.archived ? undefined : <EditLinks asset={asset} linked={monitors} />}
        >
          {monitors.length === 0 ? <EmptyNote>{t('inventory.monitors.empty')}</EmptyNote> : null}
          <ul className="flex flex-col divide-y">
            {monitors.map((item) => (
              <li key={item.monitorId} className="flex flex-col gap-1 py-2">
                <span className="flex flex-wrap items-center gap-x-2">
                  {item.kind === 'service' ? (
                    <Link
                      className={`underline underline-offset-4 ${TOUCH_LINK}`}
                      to={`/services/${item.monitorId}`}
                    >
                      {item.name}
                    </Link>
                  ) : (
                    <span>{item.name}</span>
                  )}
                  <span className="text-sm text-muted-foreground">
                    {[
                      t(`inventory.monitors.kind.${item.kind}`),
                      item.primary ? t('inventory.monitors.isPrimary') : '',
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </span>
                <StatusLine status={item.status} stale={item.stale} checkedAt={item.checkedAt} />
              </li>
            ))}
          </ul>
        </Section>
      )}
    </Loaded>
  );
}

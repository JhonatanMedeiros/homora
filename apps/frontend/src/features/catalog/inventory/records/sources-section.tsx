import { Button } from '@homora/ui/button';
import { inventorySuggestionRoutes, type Asset, type AssetSource } from '@homora/contracts';
import { api } from '@/lib/api-client';
import { useApiQuery } from '@/lib/server-state';
import { formatDateTime, t } from '@/i18n/index';
import { Section } from '../section';
import { useInventoryAction } from '../use-inventory';

function Source({ asset, source }: { asset: Asset; source: AssetSource }) {
  const unlink = useInventoryAction(
    () =>
      api.request(inventorySuggestionRoutes.unlink, {
        params: { uid: asset.uid },
        body: { connectionId: source.connectionId, externalId: source.externalId },
      }),
    { success: t('inventory.saved') },
  );
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 py-2">
      <div className="min-w-0">
        <span className="break-words">
          {source.connectionName}: {source.label}
        </span>
        <span className="block text-sm text-muted-foreground">
          {t('inventory.sources.approved', { when: formatDateTime(source.approvedAt) })}
          {source.stale ? ` · ${t('inventory.sources.stale')}` : ''}
        </span>
      </div>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={unlink.isPending}
        aria-label={t('inventory.sources.unlinkNamed', { name: source.label })}
        onClick={() => unlink.mutate(null)}
      >
        {t('inventory.sources.unlink')}
      </Button>
    </li>
  );
}

/** Shown only for records a person linked to a connected source. */
export function SourcesSection({ asset }: { asset: Asset }) {
  const sources = useApiQuery(inventorySuggestionRoutes.sources, {
    params: { uid: asset.uid },
  }).data?.sources;
  if (!sources?.length) return null;
  return (
    <Section title={t('inventory.sources.title')}>
      <ul className="flex flex-col divide-y">
        {sources.map((source) => (
          <Source
            key={`${source.connectionId}:${source.externalId}`}
            asset={asset}
            source={source}
          />
        ))}
      </ul>
    </Section>
  );
}

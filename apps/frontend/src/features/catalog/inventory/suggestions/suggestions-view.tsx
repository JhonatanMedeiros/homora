import { Button } from '@homora/ui/button';
import { useState } from 'react';
import { Link } from 'react-router';
import { inventorySuggestionRoutes, type SuggestionSource } from '@homora/contracts';
import { EmptyNote } from '@/components/empty-note';
import { useApiQuery } from '@/lib/server-state';
import { formatDateTime, t } from '@/i18n/index';
import { assetPath } from '../paths';
import { Loaded, Section } from '../section';
import { SuggestionRow } from './suggestion-row';

function Source({ source }: { source: SuggestionSource }) {
  // Skipping hides an item for this visit only; rejecting is remembered.
  const [skipped, setSkipped] = useState<readonly string[]>([]);
  const [rejected, setRejected] = useState(false);
  const shown = source.suggestions.filter(
    (item) => !skipped.includes(item.externalId) && (rejected || item.status !== 'dismissed'),
  );
  const hidden = source.suggestions.filter((item) => item.status === 'dismissed').length;
  return (
    <Section
      title={source.name}
      actions={
        hidden > 0 ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-pressed={rejected}
            onClick={() => setRejected(!rejected)}
          >
            {t('inventory.suggestions.showRejected', { count: hidden })}
          </Button>
        ) : undefined
      }
    >
      <p className="text-sm text-muted-foreground">
        {t(`inventory.suggestions.state.${source.state}`)} ·{' '}
        {t('inventory.suggestions.readAt', { when: formatDateTime(source.observedAt) })}
      </p>
      {source.missing.length > 0 ? (
        <ul className="flex flex-col gap-1 text-sm">
          {source.missing.map((item) => (
            <li key={item.externalId}>
              {t('inventory.suggestions.gone', { label: item.label })}{' '}
              <Link
                className="underline underline-offset-4 pointer-coarse:inline-flex pointer-coarse:min-h-11 pointer-coarse:items-center"
                to={assetPath(item.asset.uid)}
              >
                {item.asset.name}
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
      <ul className="flex flex-col divide-y">
        {shown.map((item) => (
          <SuggestionRow
            key={item.externalId}
            connectionId={source.connectionId}
            item={item}
            onSkip={() => setSkipped([...skipped, item.externalId])}
          />
        ))}
      </ul>
    </Section>
  );
}

export function SuggestionsView() {
  const query = useApiQuery(inventorySuggestionRoutes.list);
  return (
    <Loaded query={query}>
      {({ sources }) => (
        <div className="flex flex-col gap-4">
          <p className="text-sm text-muted-foreground">{t('inventory.suggestions.intro')}</p>
          {sources.length === 0 ? <EmptyNote>{t('inventory.suggestions.none')}</EmptyNote> : null}
          {sources.map((source) => (
            <Source key={source.connectionId} source={source} />
          ))}
        </div>
      )}
    </Loaded>
  );
}

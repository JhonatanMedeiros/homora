import { Button } from '@homora/ui/button';
import { t } from '@/i18n/index';
import type { useHostMapServicePanel } from './use-host-map-service-panel';

type Suggestion = NonNullable<ReturnType<typeof useHostMapServicePanel>['suggestion']>;

/** The host Homora thinks a service runs on, why, and the buttons that accept or dismiss it. */
export function HostMapSuggestionCard({
  suggestion,
  canEdit,
  onLink,
  onDismiss,
}: {
  suggestion: Suggestion;
  canEdit: boolean;
  onLink: () => void;
  onDismiss: () => void;
}) {
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-primary/50 bg-accent/40 p-3 text-sm">
      <span className="font-semibold">
        {t(suggestion.strong ? 'map.suggest.strong' : 'map.suggest.medium')}: {suggestion.guest}
      </span>
      {suggestion.ambiguous && (
        <p className="text-muted-foreground">{t('hosts.suggest.ambiguous')}</p>
      )}
      {suggestion.evidence.length > 0 && (
        <ul aria-label={t('map.suggest.evidence')} className="text-xs text-muted-foreground">
          {suggestion.evidence.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      )}
      {canEdit && (
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" className="pointer-coarse:h-11" onClick={onLink}>
            {t('map.suggest.link', { guest: suggestion.guest })}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="pointer-coarse:h-11"
            onClick={onDismiss}
          >
            {t('map.suggest.dismiss')}
          </Button>
        </div>
      )}
    </div>
  );
}

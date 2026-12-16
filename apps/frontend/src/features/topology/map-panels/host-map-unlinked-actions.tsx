import { Button } from '@homora/ui/button';
import { t } from '@/i18n/index';
import type { Service } from '@homora/shared';

import type { useHostMapState } from '../map-state/index';

type State = ReturnType<typeof useHostMapState>;

/** Finds hosts for the cards that run on none, and links the suggested ones at once. */
export function UnlinkedActions({
  suggestions,
  editing,
  services,
}: {
  suggestions: State['suggestions'];
  editing: State['editing'];
  services: Service[];
}) {
  return (
    <span className="flex flex-wrap items-center justify-end gap-2">
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="pointer-coarse:h-11"
        disabled={suggestions.status === 'loading'}
        onClick={() => void suggestions.load()}
      >
        {t(suggestions.status === 'loading' ? 'map.unlinked.finding' : 'map.unlinked.find')}
      </Button>
      {suggestions.bulk.length > 0 && (
        <Button
          type="button"
          size="sm"
          className="pointer-coarse:h-11"
          onClick={() =>
            void editing.linkMany(
              suggestions.bulk.flatMap(({ serviceId, candidate }) => {
                const service = services.find((item) => item.id === serviceId);
                return service ? [{ service, host: candidate.host }] : [];
              }),
            )
          }
        >
          {t('map.unlinked.linkSuggested', {
            count: suggestions.bulk.length,
          })}
        </Button>
      )}
    </span>
  );
}

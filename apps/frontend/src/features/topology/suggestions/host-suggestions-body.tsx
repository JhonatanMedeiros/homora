import { useEffect } from 'react';
import type { Service } from '@homora/shared';
import { Button } from '@homora/ui/button';
import { SheetDescription, SheetHeader, SheetTitle } from '@homora/ui/sheet';
import { Spinner } from '@homora/ui/spinner';
import { t } from '@/i18n/index';
import { HostSuggestionCandidateRow, HostSuggestionManualRow } from './host-suggestion-rows';
import { HostSuggestionsStatus } from './host-suggestions-status';
import { useHostSuggestionReview } from './use-host-suggestion-review';
import { useHostSuggestions } from './use-host-suggestions';

/** The suggestions, one row each, with the buttons that accept the selected ones. */
export function SuggestionsBody({
  services,
  onChanged,
  onChooseManually,
}: {
  services: Service[];
  /** Called after a link or unlink so Home reloads the cards. */
  onChanged: () => void;
  /** Opens the service form, where the host can be chosen by hand. */
  onChooseManually: (service: Service) => void;
}) {
  const { items, status, partial, load, link, dismiss } = useHostSuggestions();
  const review = useHostSuggestionReview({ items, link, dismiss, onChanged });
  const {
    selected,
    setSelected,
    decisions,
    busy,
    error,
    withCandidate,
    withoutCandidate,
    run,
    accept,
    acceptSelected,
    undo,
    dismissCandidate,
  } = review;

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <>
      <SheetHeader>
        <SheetTitle>{t('hosts.suggest.title')}</SheetTitle>
        <SheetDescription>{t('hosts.suggest.description')}</SheetDescription>
      </SheetHeader>
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 pb-4">
        <HostSuggestionsStatus
          status={status}
          partial={partial}
          error={error}
          empty={items.length === 0}
          onRetry={() => void load()}
        />
        <ul className="flex flex-col gap-3">
          {withCandidate.map((item) => (
            <HostSuggestionCandidateRow
              key={item.serviceId}
              item={item}
              service={services.find((service) => service.id === item.serviceId)}
              selected={selected.has(item.serviceId)}
              decision={decisions[item.serviceId]}
              busy={busy}
              onSelect={(checked) =>
                setSelected((current) => {
                  const next = new Set(current);
                  if (checked) next.add(item.serviceId);
                  else next.delete(item.serviceId);
                  return next;
                })
              }
              onAccept={(candidate) => void run(() => accept(item.serviceId, candidate))}
              onDismiss={(candidate) => void dismissCandidate(item.serviceId, candidate)}
              onUndo={() => void undo(item.serviceId)}
              onChooseManually={onChooseManually}
            />
          ))}
          {withoutCandidate.map((item) => {
            const service = services.find((entry) => entry.id === item.serviceId);
            return service ? (
              <HostSuggestionManualRow
                key={item.serviceId}
                service={service}
                onChooseManually={onChooseManually}
              />
            ) : null;
          })}
        </ul>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t p-4">
        <Button
          type="button"
          variant="ghost"
          className="pointer-coarse:h-11"
          disabled={busy || status === 'loading'}
          onClick={() => void load()}
        >
          {t('hosts.suggest.refresh')}
        </Button>
        <Button
          type="button"
          className="pointer-coarse:h-11"
          disabled={busy || selected.size === 0}
          onClick={() => void acceptSelected()}
        >
          {busy && <Spinner data-icon="inline-start" />}
          {t('hosts.suggest.acceptSelected', { count: selected.size })}
        </Button>
      </div>
    </>
  );
}

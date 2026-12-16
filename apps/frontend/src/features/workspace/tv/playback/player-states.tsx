import { Button } from '@homora/ui/button';
import { t } from '@/i18n/index';
import type { Skipped } from '../slides/index';
import { skippedReason } from '../slides/index';

export function Waiting({ failed }: { failed: boolean }) {
  return (
    <p role="status" className="m-auto text-xl text-muted-foreground">
      {failed ? t('tv.unreachable') : t('tv.loading')}
    </p>
  );
}

/** No screen of the playlist can be shown: say why and offer a way on, instead of looping. */
export function NothingToShow({
  skipped,
  onSettings,
  onExit,
}: {
  skipped: Skipped[];
  onSettings?: () => void;
  onExit: () => void;
}) {
  return (
    <div className="m-auto flex max-w-xl flex-col gap-4 overflow-auto rounded-xl border bg-card p-6">
      <h1 className="text-2xl">{t('tv.nothing.title')}</h1>
      {skipped.length > 0 ? (
        <ul className="flex list-disc flex-col gap-1 pl-5 text-muted-foreground">
          {skipped.map((item) => (
            <li key={item.entry.id}>{skippedReason(item)}</li>
          ))}
        </ul>
      ) : (
        <p className="text-muted-foreground">{t('tv.nothing.empty')}</p>
      )}
      <div className="flex flex-wrap gap-2">
        {onSettings && (
          <Button type="button" onClick={onSettings}>
            {t('tv.settings')}
          </Button>
        )}
        <Button type="button" variant="outline" onClick={onExit}>
          {t('tv.exit')}
        </Button>
      </div>
    </div>
  );
}

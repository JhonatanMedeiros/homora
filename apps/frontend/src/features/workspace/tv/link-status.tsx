import { formatTime, t } from '@/i18n';
import type { TvPresentation } from './use-tv-view';
import type { WakeLockStatus } from './presentation/index';

/** What the display itself cannot do now: old figures, a lost server, a screen that may sleep. */
export function LinkStatus({
  presentation,
  wakeLock,
}: {
  presentation: TvPresentation;
  wakeLock: WakeLockStatus;
}) {
  const { link, updatedAt } = presentation;
  const time = formatTime(updatedAt!);
  return (
    <div role="status" className="flex flex-col gap-2 text-sm empty:hidden">
      {link !== 'fresh' && (
        <p
          className={
            link === 'recovered'
              ? 'rounded-lg border border-success bg-card px-3 py-2'
              : 'rounded-lg border border-warning bg-card px-3 py-2'
          }
        >
          {t(`tv.link.${link}`, { time })}
        </p>
      )}
      {(wakeLock === 'unsupported' || wakeLock === 'rejected') && (
        <p className="text-muted-foreground">{t(`tv.wakeLock.${wakeLock}`)}</p>
      )}
    </div>
  );
}

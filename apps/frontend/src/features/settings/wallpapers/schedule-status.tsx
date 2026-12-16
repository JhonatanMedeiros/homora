import { useEffect, useState } from 'react';
import {
  currentWeather,
  decideWallpaper,
  nextWallpaperChange,
  parseWallpaperPlan,
  planTimeZone,
  type Appearance,
  type AssetFacts,
  type LibraryEntry,
  type WallpaperPlan,
  type WallpaperSchedules,
} from '@homora/shared';
import { t, type MessageKey } from '@/i18n';
import { scheduleContext } from '../backgrounds/index';
import { entryName } from './names';

const formatMoment = (instant: number, timeZone: string) =>
  new Intl.DateTimeFormat(document.documentElement.lang || undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone,
  }).format(instant);

/** A clock that moves once a minute, the finest step a schedule has. */
function useMinute() {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

/** Which rule wins now, why, and when the picture is expected to change. */
export function ScheduleStatus({
  plan,
  look,
  assets,
  weather,
  library,
}: {
  plan: WallpaperPlan;
  /** The look the schedule is shown over. */
  look: Appearance;
  assets: AssetFacts[];
  weather: WallpaperSchedules['weather'];
  library: readonly LibraryEntry[];
}) {
  const now = useMinute();
  if (!parseWallpaperPlan(plan)) return null;
  const { context } = scheduleContext(look, { assets, weather }, plan.weatherWidgetId);
  const judged = { ...context, now };
  const { rule, wallpaper } = decideWallpaper(plan, judged);
  const next = nextWallpaperChange(plan, judged);
  const shown = wallpaper ? entryName(library, wallpaper.asset) : t('wallpapers.lookPicture');
  const usesWeather = plan.rules.some((item) => item.when.type === 'sky');
  return (
    <div role="status" className="flex flex-col gap-1 rounded-lg bg-muted p-3 text-sm">
      <p>
        {rule === null
          ? t('wallpapers.nowFallback', { picture: shown })
          : t('wallpapers.nowRule', {
              number: rule + 1,
              condition: t(`wallpapers.condition.${plan.rules[rule]!.when.type}` as MessageKey),
              picture: shown,
            })}
      </p>
      <p className="text-muted-foreground">
        {next
          ? t('wallpapers.nextChange', {
              time: formatMoment(next.at, planTimeZone(plan, context.browserTimeZone)),
              picture: next.decision.wallpaper
                ? entryName(library, next.decision.wallpaper.asset)
                : t('wallpapers.lookPicture'),
            })
          : t('wallpapers.noChange')}
      </p>
      {usesWeather && !currentWeather(judged) && (
        <p className="text-muted-foreground">{t('wallpapers.weatherUnavailable')}</p>
      )}
    </div>
  );
}

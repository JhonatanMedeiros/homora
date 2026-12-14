import { Button } from '@homora/ui/button';
import { t } from '@/i18n';
import type { TvPresentation } from '../use-tv-view';
import { ClockFace } from './clock-face';
import { headline } from './health';

/** A quiet screen: a dim clock and one sentence of health. */
export function RestScreen({
  presentation,
  onWake,
}: {
  presentation: TvPresentation;
  onWake: () => void;
}) {
  return (
    <div className="m-auto flex flex-col items-center gap-6 text-center">
      <div className="flex flex-col items-center gap-4 opacity-60">
        <ClockFace />
        <p className="text-xl">{headline(presentation.view, presentation.stale)}</p>
      </div>
      <Button type="button" variant="ghost" onClick={onWake}>
        {t('tv.rest.back')}
      </Button>
    </div>
  );
}

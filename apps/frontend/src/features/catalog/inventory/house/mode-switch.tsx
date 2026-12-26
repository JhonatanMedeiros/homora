/** What the tab shows: the estimate on a band, or the plan being edited. */
import { HOUSE_BANDS, type HouseBand } from '@homora/shared';
import { ToggleGroup, ToggleGroupItem } from '@homora/ui/toggle-group';
import { t } from '@/i18n';
import { bandName } from '../devices/index';

export type Mode = 'signal' | 'edit';

export function ModeSwitch({
  mode,
  band,
  onMode,
  onBand,
}: {
  mode: Mode;
  band: HouseBand;
  onMode: (mode: Mode) => void;
  onBand: (band: HouseBand) => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <ToggleGroup
        type="single"
        variant="outline"
        value={mode}
        aria-label={t('house.mode')}
        onValueChange={(value) => value && onMode(value as Mode)}
      >
        <ToggleGroupItem value="signal">{t('house.mode.signal')}</ToggleGroupItem>
        <ToggleGroupItem value="edit">{t('house.mode.edit')}</ToggleGroupItem>
      </ToggleGroup>
      {mode === 'signal' ? (
        <ToggleGroup
          type="single"
          variant="outline"
          value={band}
          aria-label={t('house.band')}
          onValueChange={(value) => value && onBand(value as HouseBand)}
        >
          {HOUSE_BANDS.map((item) => (
            <ToggleGroupItem key={item} value={item}>
              {bandName(item)}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      ) : null}
    </div>
  );
}

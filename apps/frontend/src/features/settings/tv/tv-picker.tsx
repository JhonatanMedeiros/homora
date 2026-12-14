import { Button } from '@homora/ui/button';
import { PRESET_IDS, type PresetId } from '@/features/workspace/tv/presets';
import { t } from '@/i18n';
import { TrustedWarning } from './trusted-warning';

/** The first screen of TV Mode: what to present, with nothing starting by itself. */
export function TvPicker({
  onStart,
  onExit,
}: {
  onStart: (preset: PresetId) => void;
  onExit: () => void;
}) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col justify-center gap-6 p-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl">{t('tv.title')}</h1>
        <p className="text-muted-foreground">{t('tvSetup.choose')}</p>
      </header>
      <ul className="grid gap-3 sm:grid-cols-2">
        {PRESET_IDS.map((preset) => (
          <li key={preset} className="flex">
            <Button
              type="button"
              variant="outline"
              className="h-auto w-full flex-col items-start justify-start gap-1 p-4 text-left whitespace-normal"
              onClick={() => onStart(preset)}
            >
              <span className="text-base font-semibold">{t(`tvSetup.preset.${preset}`)}</span>
              <span className="font-normal text-muted-foreground">
                {t(`tvSetup.preset.${preset}Hint`)}
              </span>
            </Button>
          </li>
        ))}
      </ul>
      <TrustedWarning />
      <Button type="button" variant="ghost" className="w-fit" onClick={onExit}>
        {t('tvSetup.exit')}
      </Button>
    </div>
  );
}

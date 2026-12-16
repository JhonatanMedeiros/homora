import { Button } from '@homora/ui/button';
import { presetProfile } from '@/features/workspace/tv/profiles/index';
import type { PresetId, TvProfile } from '@/features/workspace/tv/profiles/index';
import { entryTitle } from '@/features/workspace/tv/slides/index';
import { t } from '@/i18n/index';

/**
 * A preset and what is in it, screen by screen. Starting it opens a draft: nothing saved changes
 * until it is saved as a profile.
 */
export function PresetCard({
  preset,
  onStart,
}: {
  preset: PresetId;
  onStart: (draft: TvProfile) => void;
}) {
  const profile = presetProfile(preset, t(`tvSetup.preset.${preset}`));
  const screens = profile.playlist.map((entry) =>
    profile.rotate
      ? `${entryTitle(entry)} ${entry.seconds ?? profile.seconds}s`
      : entryTitle(entry),
  );
  return (
    <li className="flex">
      <Button
        type="button"
        variant="outline"
        className="h-auto w-full flex-col items-start justify-start gap-1 p-4 text-left whitespace-normal"
        onClick={() => onStart(profile)}
      >
        <span className="text-base font-semibold">{profile.name}</span>
        <span className="font-normal text-muted-foreground">
          {t(`tvSetup.preset.${preset}Hint`)}
        </span>
        <span className="text-xs font-normal text-muted-foreground">{screens.join(' · ')}</span>
      </Button>
    </li>
  );
}

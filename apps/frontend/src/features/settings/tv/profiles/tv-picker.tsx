import { Button } from '@homora/ui/button';
import { PRESET_IDS, type TvProfile } from '@/features/workspace/tv/profiles/index';
import type { TvStoreAccess } from '@/features/workspace/tv/use-tv-store';
import { t } from '@/i18n/index';
import { PresetCard } from './preset-card';
import { ProfileTools } from './profile-tools';
import { SavedProfiles } from './saved-profiles';
import { TrustedWarning } from '../privacy/index';

type Props = {
  access: TvStoreAccess;
  onStart: (profile: TvProfile, saved: boolean) => void;
  onExit: () => void;
};

/** The first screen of TV Mode: what to present, with nothing starting by itself. */
export function TvPicker({ access, onStart, onExit }: Props) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col justify-center gap-6 p-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl">{t('tv.title')}</h1>
        <p className="text-muted-foreground">{t('tvSetup.choose')}</p>
      </header>
      {access.problem && (
        <p role="alert" className="rounded-lg border p-3 text-sm">
          {t(`tvSetup.storage.${access.problem}`)}
        </p>
      )}
      {access.ready && (
        <section className="flex flex-col gap-3" aria-labelledby="tv-profiles">
          <h2 id="tv-profiles" className="text-lg font-semibold">
            {t('tvSetup.profiles.title')}
          </h2>
          <SavedProfiles access={access} onStart={(profile) => onStart(profile, true)} />
          <ProfileTools access={access} />
        </section>
      )}
      <section className="flex flex-col gap-3" aria-labelledby="tv-presets">
        <h2 id="tv-presets" className="text-lg font-semibold">
          {t('tvSetup.presets')}
        </h2>
        <ul className="grid gap-3 sm:grid-cols-2">
          {PRESET_IDS.map((preset) => (
            <PresetCard key={preset} preset={preset} onStart={(draft) => onStart(draft, false)} />
          ))}
        </ul>
      </section>
      <TrustedWarning />
      <Button type="button" variant="ghost" className="w-fit" onClick={onExit}>
        {t('tvSetup.exit')}
      </Button>
    </main>
  );
}

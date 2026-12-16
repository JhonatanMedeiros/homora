import {
  PRIVACY_MODES,
  type ProfileChange,
  type TvPrivacy,
  type TvProfile,
} from '@/features/workspace/tv/profiles/index';
import { useTvCatalog } from '@/features/workspace/tv/data/index';
import { t } from '@/i18n/index';
import { DetailChoices } from '../profiles/index';
import { Choice, Toggle } from '../playback/index';
import { PrivacyExclusions } from './privacy-exclusions';
import { WidgetExclusions } from './widget-exclusions';

export function PrivacyOptions({
  profile,
  onChange,
}: {
  profile: TvProfile;
  onChange: ProfileChange;
}) {
  const catalog = useTvCatalog();
  const value = profile.privacy;
  const set = (change: Partial<TvPrivacy>) =>
    onChange((now) => ({ ...now, privacy: { ...now.privacy, ...change } }));
  return (
    <div className="flex flex-col gap-4">
      <p className="rounded-lg border p-3 text-sm text-muted-foreground">
        {t('tvSetup.privacy.intro')}
      </p>
      <Choice
        id="tv-privacy-mode"
        label={t('tvSetup.privacy.mode')}
        value={value.mode}
        options={PRIVACY_MODES}
        name={(mode) => t(`tvSetup.mode.${mode}`)}
        onChange={(mode) => set({ mode })}
      />
      <p className="text-sm text-muted-foreground">{t(`tvSetup.privacy.about.${value.mode}`)}</p>
      {value.mode === 'discreet' && (
        <Toggle
          id="tv-show-names"
          label={t('tvSetup.privacy.showNames')}
          checked={value.showNames}
          onChange={(showNames) => set({ showNames })}
        />
      )}
      {value.mode === 'technical' && (
        <DetailChoices value={value.details} onChange={(details) => set({ details })} />
      )}
      {catalog && <PrivacyExclusions value={value} catalog={catalog} onChange={set} />}
      <WidgetExclusions privacy={value} onChange={(widgets) => set({ widgets })} />
    </div>
  );
}

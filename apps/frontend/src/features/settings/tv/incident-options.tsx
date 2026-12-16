import {
  INCIDENT_MODES,
  type ProfileChange,
  type TvIncidentSettings,
  type TvProfile,
} from '@/features/workspace/tv/profiles/index';
import { useTvCatalog } from '@/features/workspace/tv/data/index';
import { t } from '@/i18n';
import { IncidentFilters } from './incident-filters';
import { IncidentSound } from './incident-sound';
import { Choice, Toggle } from './playback/index';

export function IncidentOptions({
  profile,
  onChange,
}: {
  profile: TvProfile;
  onChange: ProfileChange;
}) {
  const catalog = useTvCatalog();
  const value = profile.incidents;
  const set = (change: Partial<TvIncidentSettings>) =>
    onChange((now) => ({ ...now, incidents: { ...now.incidents, ...change } }));
  return (
    <div className="flex flex-col gap-4">
      <Choice
        id="tv-incident-mode"
        label={t('tvSetup.incidents.mode')}
        value={value.mode}
        options={INCIDENT_MODES}
        name={(mode) => t(`tvSetup.incidents.mode.${mode}`)}
        onChange={(mode) => set({ mode })}
      />
      {value.mode !== 'off' && (
        <>
          <IncidentFilters value={value} catalog={catalog} onChange={set} />
          <Toggle
            id="tv-incident-qr"
            label={t('tvSetup.incidents.qr')}
            checked={value.qr}
            onChange={(qr) => set({ qr })}
          />
          <p className="text-sm text-muted-foreground">{t('tvSetup.incidents.qrHint')}</p>
          <IncidentSound value={value.sound} onChange={(sound) => set({ sound })} />
        </>
      )}
    </div>
  );
}

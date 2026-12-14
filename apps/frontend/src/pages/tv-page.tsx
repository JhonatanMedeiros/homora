import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { useAppearance } from '@/features/settings/use-appearance';
import { useCustomCss } from '@/features/settings/use-custom-css';
import { TvPicker } from '@/features/settings/tv/tv-picker';
import { TvSession } from '@/features/settings/tv/tv-session';
import { pageProfile, presetProfile } from '@/features/workspace/tv/presets';
import type { PresetId, TvProfile } from '@/features/workspace/tv/profile';
import { t } from '@/i18n';
import { clearPresentedPage, placeToReturnTo, presentedPage } from '@/lib/tv-route';

/** TV Mode: the picker unless a page was asked for, then the presentation. It inherits the dashboard's whole appearance. */
export function TvPage() {
  useAppearance();
  useCustomCss();
  const navigate = useNavigate();
  // "Present on TV" skips the picker with a profile that lives only as long as this view.
  const [profile, setProfile] = useState<TvProfile | null>(() => {
    const page = presentedPage();
    return page === null ? null : pageProfile(page, t('pages.present'));
  });
  useEffect(clearPresentedPage, []);
  const exit = () => void navigate(placeToReturnTo());
  const start = (preset: PresetId) =>
    setProfile(presetProfile(preset, t(`tvSetup.preset.${preset}`)));

  if (profile === null) return <TvPicker onStart={start} onExit={exit} />;
  return (
    <TvSession
      profile={profile}
      onChange={(change) => setProfile((now) => now && change(now))}
      onChooseProfile={() => setProfile(null)}
      onExit={exit}
    />
  );
}

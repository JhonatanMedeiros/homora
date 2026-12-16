import { FormSelect, FormSelectOption } from '@homora/ui/form-select';
import { Label } from '@homora/ui/label';
import { Switch } from '@homora/ui/switch';
import {
  OVERFLOWS,
  TRANSITIONS,
  type ProfileChange,
  type TvProfile,
} from '@/features/workspace/tv/profiles/index';
import { t } from '@/i18n/index';
import { DurationInput } from '../scheduling/index';

/** How the playlist runs: rotation, default time, transition and what to do with long screens. */
export function PlaybackOptions({
  profile,
  onChange,
}: {
  profile: TvProfile;
  onChange: ProfileChange;
}) {
  const set = (change: Partial<TvProfile>) => onChange((now) => ({ ...now, ...change }));
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="flex items-center gap-2 sm:col-span-2">
        <Switch
          id="tv-rotate"
          checked={profile.rotate}
          onCheckedChange={(rotate) => set({ rotate })}
        />
        <Label htmlFor="tv-rotate">{t('tvSetup.editor.rotate')}</Label>
      </div>
      <div className="flex flex-col gap-1 sm:col-span-2">
        <div className="flex items-center gap-2">
          <Switch
            id="tv-awake"
            checked={profile.keepAwake}
            onCheckedChange={(keepAwake) => set({ keepAwake })}
          />
          <Label htmlFor="tv-awake">{t('tvSetup.editor.keepAwake')}</Label>
        </div>
        <p className="text-sm text-muted-foreground">{t('tvSetup.editor.keepAwakeHint')}</p>
      </div>
      <div className="flex flex-col gap-1 sm:col-span-2">
        <div className="flex items-center gap-2">
          <Switch
            id="tv-shift"
            checked={profile.pixelShift}
            onCheckedChange={(pixelShift) => set({ pixelShift })}
          />
          <Label htmlFor="tv-shift">{t('tvSetup.editor.pixelShift')}</Label>
        </div>
        <p className="text-sm text-muted-foreground">{t('tvSetup.editor.pixelShiftHint')}</p>
      </div>
      <div className="flex flex-col gap-1">
        <Label htmlFor="tv-seconds">{t('tvSetup.editor.defaultSeconds')}</Label>
        <DurationInput
          id="tv-seconds"
          label={t('tvSetup.editor.defaultSeconds')}
          value={profile.seconds}
          onChange={(seconds) => seconds !== null && set({ seconds })}
        />
      </div>
      <div className="flex flex-col gap-1">
        <Label htmlFor="tv-transition">{t('tvSetup.editor.transition')}</Label>
        <FormSelect
          id="tv-transition"
          value={profile.transition}
          onChange={(event) => set({ transition: event.target.value as TvProfile['transition'] })}
        >
          {TRANSITIONS.map((value) => (
            <FormSelectOption key={value} value={value}>
              {t(`tvSetup.transition.${value}`)}
            </FormSelectOption>
          ))}
        </FormSelect>
      </div>
      <div className="flex flex-col gap-1 sm:col-span-2">
        <Label htmlFor="tv-overflow">{t('tvSetup.editor.overflow')}</Label>
        <FormSelect
          id="tv-overflow"
          value={profile.overflow}
          onChange={(event) => set({ overflow: event.target.value as TvProfile['overflow'] })}
        >
          {OVERFLOWS.map((value) => (
            <FormSelectOption key={value} value={value}>
              {t(`tvSetup.overflow.${value}`)}
            </FormSelectOption>
          ))}
        </FormSelect>
      </div>
    </div>
  );
}

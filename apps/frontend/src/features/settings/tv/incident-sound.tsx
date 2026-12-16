import { useState } from 'react';
import { Button } from '@homora/ui/button';
import { Input } from '@homora/ui/input';
import { chime } from '@/features/workspace/tv/chime';
import type { TvIncidentSettings } from '@/features/workspace/tv/profiles/index';
import { t } from '@/i18n';
import { Field, Toggle } from './playback/index';

type Sound = TvIncidentSettings['sound'];

/** Sounds are made here, off until someone turns them on. */
export function IncidentSound({
  value,
  onChange,
}: {
  value: Sound;
  onChange: (value: Sound) => void;
}) {
  const [blocked, setBlocked] = useState(false);
  const set = (change: Partial<Sound>) => onChange({ ...value, ...change });
  return (
    <div className="flex flex-col gap-3">
      <Toggle
        id="tv-sound"
        label={t('tvSetup.sound.enabled')}
        checked={value.enabled}
        onChange={(enabled) => set({ enabled })}
      />
      {value.enabled && (
        <>
          <Field id="tv-volume" label={t('tvSetup.sound.volume')}>
            <input
              id="tv-volume"
              type="range"
              min={0}
              max={100}
              className="w-full accent-primary"
              value={Math.round(value.volume * 100)}
              onChange={(event) => set({ volume: Number(event.target.value) / 100 })}
            />
          </Field>
          <Button
            type="button"
            variant="outline"
            className="w-fit"
            onClick={() => void chime('alert', value.volume).then((ok) => setBlocked(!ok))}
          >
            {t('tvSetup.sound.test')}
          </Button>
          {blocked && (
            <p role="status" className="text-sm text-warning">
              {t('tv.alert.soundBlocked')}
            </p>
          )}
          <Toggle
            id="tv-sound-recovery"
            label={t('tvSetup.sound.recovery')}
            checked={value.recovery}
            onChange={(recovery) => set({ recovery })}
          />
          <Field id="tv-cooldown" label={t('tvSetup.sound.cooldown')}>
            <Input
              id="tv-cooldown"
              type="number"
              className="w-24"
              min={0}
              max={3600}
              value={value.cooldownSeconds}
              onChange={(event) =>
                set({
                  cooldownSeconds: Math.min(
                    3600,
                    Math.max(0, Math.round(Number(event.target.value) || 0)),
                  ),
                })
              }
            />
          </Field>
        </>
      )}
    </div>
  );
}

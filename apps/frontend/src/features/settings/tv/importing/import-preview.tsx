import { FormSelect, FormSelectOption } from '@homora/ui/form-select';
import { Label } from '@homora/ui/label';
import { Switch } from '@homora/ui/switch';
import type { Catalog, TvFile, Unbound } from '@/features/workspace/tv/profiles/index';
import { t } from '@/i18n/index';

export type ImportChoices = {
  /** By reference key; null leaves it unmatched. */
  references: Record<string, number | null>;
  /** By position in the file: what to do with a profile. */
  profiles: Record<number, 'copy' | 'replace' | 'skip'>;
  keepDetails: boolean;
};

type Props = {
  file: TvFile;
  catalog: Catalog;
  unbound: Unbound[];
  /** Names already taken here. */
  taken: Set<string>;
  choices: ImportChoices;
  onChange: (choices: ImportChoices) => void;
};

/** What the file holds and every decision it needs, before anything is written. */
export function ImportPreview({ file, catalog, unbound, taken, choices, onChange }: Props) {
  const technical = file.profiles.some((profile) => profile.privacy.mode === 'technical');
  return (
    <div className="flex flex-col gap-4">
      <ul className="flex flex-col gap-2">
        {file.profiles.map((profile, index) => (
          <li key={profile.id} className="flex flex-col gap-2 rounded-lg border p-3">
            <p className="font-medium">{profile.name}</p>
            <p className="text-sm text-muted-foreground">
              {t('tvSetup.import.summary', {
                screens: profile.playlist.length,
                mode: t(`tvSetup.mode.${profile.privacy.mode}`),
              })}
            </p>
            <FormSelect
              aria-label={t('tvSetup.import.action', { name: profile.name })}
              value={choices.profiles[index] ?? 'copy'}
              onChange={(event) =>
                onChange({
                  ...choices,
                  profiles: {
                    ...choices.profiles,
                    [index]: event.target.value as 'copy' | 'replace' | 'skip',
                  },
                })
              }
            >
              <FormSelectOption value="copy">{t('tvSetup.import.copy')}</FormSelectOption>
              {taken.has(profile.name) && (
                <FormSelectOption value="replace">{t('tvSetup.import.replace')}</FormSelectOption>
              )}
              <FormSelectOption value="skip">{t('tvSetup.import.skip')}</FormSelectOption>
            </FormSelect>
          </li>
        ))}
      </ul>
      {unbound.length > 0 && (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm">{t('tvSetup.import.unbound')}</legend>
          {unbound.map((item) => (
            <div key={item.key} className="flex flex-col gap-1">
              <Label>
                {t(`tvSetup.import.kind.${item.kind}`)}: {item.name}
              </Label>
              <FormSelect
                aria-label={t('tvSetup.import.match', { name: item.name })}
                value={choices.references[item.key] ?? 0}
                onChange={(event) =>
                  onChange({
                    ...choices,
                    references: {
                      ...choices.references,
                      [item.key]: Number(event.target.value) || null,
                    },
                  })
                }
              >
                <FormSelectOption value={0}>{t('tvSetup.import.unmatched')}</FormSelectOption>
                {catalog[item.kind].map((option) => (
                  <FormSelectOption key={option.id} value={option.id}>
                    {option.name}
                  </FormSelectOption>
                ))}
              </FormSelect>
            </div>
          ))}
        </fieldset>
      )}
      {technical && (
        <div className="flex items-center gap-2">
          <Switch
            id="tv-import-details"
            checked={choices.keepDetails}
            onCheckedChange={(keepDetails) => onChange({ ...choices, keepDetails })}
          />
          <Label htmlFor="tv-import-details">{t('tvSetup.import.keepDetails')}</Label>
        </div>
      )}
    </div>
  );
}

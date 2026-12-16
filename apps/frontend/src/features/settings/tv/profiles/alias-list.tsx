import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { FormSelect, FormSelectOption } from '@homora/ui/form-select';
import { Input } from '@homora/ui/input';
import { NAME_MAX, type Ref, type TvPrivacy } from '@/features/workspace/tv/profiles/index';
import { t } from '@/i18n/index';

type Alias = TvPrivacy['aliases'][number];

/** Names to show in place of the real ones, on the presentation only. */
export function AliasList({
  services,
  value,
  onChange,
}: {
  services: Ref[];
  value: Alias[];
  onChange: (value: Alias[]) => void;
}) {
  const [chosen, setChosen] = useState(0);
  const [alias, setAlias] = useState('');
  const add = (event: FormEvent) => {
    event.preventDefault();
    const service = services.find((item) => item.id === chosen);
    if (!service || !alias.trim()) return;
    onChange([
      ...value.filter((item) => item.id !== service.id),
      { ...service, alias: alias.trim() },
    ]);
    setAlias('');
    setChosen(0);
  };
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-sm font-medium">{t('tvSetup.privacy.aliases')}</legend>
      <ul className="flex flex-col gap-1">
        {value.map((item) => (
          <li key={`${item.id}:${item.name}`} className="flex items-center gap-2 text-sm">
            <span className="min-w-0 flex-1 truncate">
              {item.name} → <strong className="font-medium">{item.alias}</strong>
            </span>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={t('tvSetup.privacy.removeAlias', { name: item.name })}
              onClick={() => onChange(value.filter((other) => other !== item))}
            >
              <X />
            </Button>
          </li>
        ))}
      </ul>
      <form className="flex flex-wrap gap-2" onSubmit={add}>
        <FormSelect
          aria-label={t('tvSetup.privacy.aliasService')}
          className="sm:w-48"
          value={chosen}
          onChange={(event) => setChosen(Number(event.target.value))}
        >
          <FormSelectOption value={0}>{t('tvSetup.privacy.aliasService')}</FormSelectOption>
          {services.map((item) => (
            <FormSelectOption key={item.id} value={item.id}>
              {item.name}
            </FormSelectOption>
          ))}
        </FormSelect>
        <Input
          className="w-40"
          aria-label={t('tvSetup.privacy.aliasName')}
          placeholder={t('tvSetup.privacy.aliasName')}
          maxLength={NAME_MAX}
          value={alias}
          onChange={(event) => setAlias(event.target.value)}
        />
        <Button type="submit" variant="outline" disabled={!chosen || !alias.trim()}>
          {t('tvSetup.privacy.addAlias')}
        </Button>
      </form>
    </fieldset>
  );
}

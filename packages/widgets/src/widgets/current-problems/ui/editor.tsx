import { Label } from '@homora/ui/label';
import { Checkbox } from '@homora/ui/checkbox';
import { Field, FieldLabel } from '@homora/ui/field';
import { FormSelect, FormSelectOption } from '@homora/ui/form-select';
import { useWidgetHost } from '../../../ui/host.js';
import { useScopeOptions } from './use-reading.js';
import { type ProblemsConfig } from '../definition.js';

export function Editor({
  config,
  onChange,
}: {
  config: ProblemsConfig;
  onChange: (config: ProblemsConfig) => void;
}) {
  const { t, monitoring } = useWidgetHost();
  const options = useScopeOptions(monitoring?.readScopes);
  const patch = (value: Partial<ProblemsConfig>) => onChange({ ...config, ...value });
  const scope = (key: 'pages' | 'groups') => (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-sm font-medium">{t(`problems.${key}`)}</legend>
      {Array.from(new Set([...options[key], ...config[key]])).map((name) => (
        <Label key={name} className="flex min-h-9 items-center gap-2 text-sm">
          <Checkbox
            checked={config[key].includes(name)}
            onCheckedChange={(checked) =>
              patch({
                [key]:
                  checked === true
                    ? [...config[key], name]
                    : config[key].filter((entry) => entry !== name),
              })
            }
          />
          {name}
        </Label>
      ))}
    </fieldset>
  );
  return (
    <div className="flex flex-col gap-4">
      <Field>
        <FieldLabel htmlFor="problems-limit">{t('problems.limit')}</FieldLabel>
        <FormSelect
          id="problems-limit"
          value={String(config.limit)}
          onChange={(event) => patch({ limit: Number(event.target.value) })}
        >
          {Array.from({ length: 10 }, (_, index) => (
            <FormSelectOption key={index + 1} value={String(index + 1)}>
              {index + 1}
            </FormSelectOption>
          ))}
        </FormSelect>
      </Field>
      <Label className="flex min-h-9 items-center gap-2 text-sm">
        <Checkbox
          checked={config.includeDegraded}
          onCheckedChange={(checked) => patch({ includeDegraded: checked === true })}
        />
        {t('problems.includeDegraded')}
      </Label>
      <p className="text-xs text-muted-foreground">{t('problems.scopeHint')}</p>
      {options.loading && (
        <p role="status" className="text-xs text-muted-foreground">
          {t('problems.loading')}
        </p>
      )}
      {options.error && (
        <p role="alert" className="text-xs text-destructive">
          {t('problems.scopeError')}
        </p>
      )}
      {scope('pages')}
      {scope('groups')}
    </div>
  );
}

import { Label } from '@homora/ui/label';
import { Checkbox } from '@homora/ui/checkbox';
import { Field, FieldLabel } from '@homora/ui/field';
import { FormSelect, FormSelectOption } from '@homora/ui/form-select';
import { useEffect, useState } from 'react';
import { useWidgetHost } from '../../../ui/host.js';
import { type MaintenanceConfig } from '../definition.js';

export function Editor({
  config,
  onChange,
}: {
  config: MaintenanceConfig;
  onChange: (config: MaintenanceConfig) => void;
}) {
  const { t, monitoring } = useWidgetHost();
  const readScopes = monitoring?.readScopes;
  const [options, setOptions] = useState<{
    pages: string[];
    groups: string[];
    loading: boolean;
    error: boolean;
  }>({ pages: [], groups: [], loading: true, error: false });
  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      try {
        if (!readScopes) throw new Error('unavailable');
        const data = await readScopes(controller.signal);
        if (!controller.signal.aborted)
          setOptions({
            pages: data.pages.map((p) => p.name),
            groups: data.groups.map((g) => g.name),
            loading: false,
            error: false,
          });
      } catch {
        if (!controller.signal.aborted)
          setOptions({ pages: [], groups: [], loading: false, error: true });
      }
    };
    void load();
    return () => controller.abort();
  }, [readScopes]);
  const patch = (value: Partial<MaintenanceConfig>) => onChange({ ...config, ...value });
  return (
    <div className="flex flex-col gap-4">
      <Field>
        <FieldLabel htmlFor="maintenance-days">{t('maintenance.horizon')}</FieldLabel>
        <FormSelect
          id="maintenance-days"
          value={String(config.days)}
          onChange={(event) => patch({ days: Number(event.target.value) as 1 | 7 | 30 })}
        >
          {[1, 7, 30].map((days) => (
            <FormSelectOption key={days} value={String(days)}>
              {t(`maintenance.${days === 1 ? '1day' : `${days}days`}`)}
            </FormSelectOption>
          ))}
        </FormSelect>
      </Field>
      <Field>
        <FieldLabel htmlFor="maintenance-limit">{t('maintenance.limit')}</FieldLabel>
        <FormSelect
          id="maintenance-limit"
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
      <p className="text-xs text-muted-foreground">{t('maintenance.scopeHint')}</p>
      {options.loading && <p role="status">{t('maintenance.loading')}</p>}
      {options.error && (
        <p role="alert" className="text-destructive">
          {t('maintenance.scopeError')}
        </p>
      )}
      {(['pages', 'groups'] as const).map((key) => (
        <fieldset key={key} className="flex flex-col gap-2">
          <legend className="text-sm font-medium">{t(`maintenance.${key}`)}</legend>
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
      ))}
    </div>
  );
}

import { Button } from '@homora/ui/button';
import { Field, FieldLabel } from '@homora/ui/field';
import { Input } from '@homora/ui/input';
import { useId } from 'react';
import { networkSourceRoutes } from '@homora/contracts';
import { DEVICE_LINK_TYPES, DEVICE_STATES } from '@homora/shared';
import { FormSelect, FormSelectOption } from '@/components/form-select';
import { useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n';
import { linkName, stateName } from './device-text';
import type { useDeviceFilters } from './use-device-filters';

function Choose({
  label,
  value,
  choices,
  onChange,
}: {
  label: string;
  value: string | undefined;
  choices: readonly (readonly [string, string])[];
  onChange: (value: string) => void;
}) {
  const id = useId();
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <FormSelect id={id} value={value ?? ''} onChange={(event) => onChange(event.target.value)}>
        <FormSelectOption value="">{t('netdev.any')}</FormSelectOption>
        {choices.map(([option, name]) => (
          <FormSelectOption key={option} value={option}>
            {name}
          </FormSelectOption>
        ))}
      </FormSelect>
    </Field>
  );
}

export function DeviceFilters({ filters }: { filters: ReturnType<typeof useDeviceFilters> }) {
  const sources = useApiQuery(networkSourceRoutes.list).data?.sources ?? [];
  const id = useId();
  const { query, set } = filters;
  const filtered = Boolean(query.q || query.state || query.link || query.source);
  return (
    <div role="search" aria-label={t('netdev.search')} className="flex flex-col gap-3">
      <Field>
        <FieldLabel htmlFor={id}>{t('netdev.search')}</FieldLabel>
        <Input
          id={id}
          type="search"
          placeholder={t('netdev.searchHint')}
          value={query.q ?? ''}
          onChange={(event) => set('q', event.target.value)}
        />
      </Field>
      <div className="grid gap-3 sm:grid-cols-3">
        <Choose
          label={t('netdev.state')}
          value={query.state}
          choices={DEVICE_STATES.map((value) => [value, stateName(value)])}
          onChange={(value) => set('state', value)}
        />
        <Choose
          label={t('netdev.link')}
          value={query.link}
          choices={DEVICE_LINK_TYPES.map((value) => [value, linkName(value)])}
          onChange={(value) => set('link', value)}
        />
        {sources.length > 0 ? (
          <Choose
            label={t('netdev.source')}
            value={query.source}
            choices={[
              ['manual', t('netdev.source.manual')],
              ...sources.map((item) => [String(item.connectionId), item.name] as const),
            ]}
            onChange={(value) => set('source', value)}
          />
        ) : null}
      </div>
      {filtered ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="self-start pointer-coarse:h-11"
          onClick={filters.clear}
        >
          {t('netdev.clear')}
        </Button>
      ) : null}
    </div>
  );
}

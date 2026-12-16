import { useState } from 'react';
import { Disclosure } from '@homora/ui/disclosure';
import { Button } from '@homora/ui/button';
import { Field, FieldLabel } from '@homora/ui/field';
import { Input } from '@homora/ui/input';
import { useId, type ReactNode } from 'react';
import type { InventoryCategory } from '@homora/contracts';
import { ASSET_KINDS, ASSET_LIFECYCLES, INSTALLATION_FILTERS } from '@homora/shared';
import { FormSelect, FormSelectOption } from '@/components/form-select';
import { t } from '@/i18n/index';
import { FILTERS, type FilterName, type Filters } from '../filter-names';
import { categoryName, kindName, lifecycleName } from '../labels';

type Choice = { value: string; label: string };
type Props = {
  filters: Filters;
  categories: readonly InventoryCategory[];
  locations: readonly Choice[];
  onChange: (name: FilterName, value: string) => void;
  onClear: () => void;
};

function Choose({
  label,
  value,
  choices,
  onChange,
}: {
  label: string;
  value: string | undefined;
  choices: readonly Choice[];
  onChange: (value: string) => void;
}): ReactNode {
  const id = useId();
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <FormSelect id={id} value={value ?? ''} onChange={(event) => onChange(event.target.value)}>
        <FormSelectOption value="">{t('inventory.filter.any')}</FormSelectOption>
        {choices.map((choice) => (
          <FormSelectOption key={choice.value} value={choice.value}>
            {choice.label}
          </FormSelectOption>
        ))}
      </FormSelect>
    </Field>
  );
}

export function AssetFilters({ filters, categories, locations, onChange, onClear }: Props) {
  const search = useId();
  const choices: [FilterName, string, Choice[]][] = [
    [
      'kind',
      t('inventory.filter.kind'),
      ASSET_KINDS.map((value) => ({ value, label: kindName(value) })),
    ],
    [
      'category',
      t('inventory.category'),
      categories.map((item) => ({ value: item.uid, label: categoryName(item) })),
    ],
    ['location', t('inventory.location'), [...locations]],
    [
      'lifecycle',
      t('inventory.lifecycle'),
      ASSET_LIFECYCLES.map((value) => ({ value, label: lifecycleName(value) })),
    ],
    [
      'installation',
      t('inventory.filter.installation'),
      INSTALLATION_FILTERS.map((value) => ({
        value,
        label: t(`inventory.installation.${value}`),
      })),
    ],
    [
      'warranty',
      t('inventory.filter.warranty'),
      (['expired', 'expiring', 'valid', 'unknown'] as const).map((value) => ({
        value,
        label: t(`inventory.warranty.${value}`),
      })),
    ],
    [
      'maintenance',
      t('inventory.filter.maintenance'),
      (['overdue', 'due', 'scheduled', 'none'] as const).map((value) => ({
        value,
        label: t(`inventory.review.${value}`),
      })),
    ],
    [
      'link',
      t('inventory.filter.link'),
      (['linked', 'unlinked'] as const).map((value) => ({
        value,
        label: t(`inventory.link.${value}`),
      })),
    ],
    ['archived', t('inventory.filter.archived'), [{ value: 'true', label: t('inventory.yes') }]],
  ];
  const active = FILTERS.filter((name) => filters[name]).length;
  const hasAdvancedFilters = active > (filters.q ? 1 : 0);
  const [previousHasFilters, setPreviousHasFilters] = useState(hasAdvancedFilters);
  const [open, setOpen] = useState(hasAdvancedFilters);
  if (previousHasFilters !== hasAdvancedFilters) {
    setPreviousHasFilters(hasAdvancedFilters);
    setOpen(hasAdvancedFilters);
  }
  return (
    <div role="search" aria-label={t('inventory.search')} className="flex flex-col gap-3">
      <Field>
        <FieldLabel htmlFor={search}>{t('inventory.search')}</FieldLabel>
        <Input
          id={search}
          type="search"
          placeholder={t('inventory.searchHint')}
          value={filters.q ?? ''}
          onChange={(event) => onChange('q', event.target.value)}
        />
      </Field>
      <Disclosure open={open} onOpenChange={setOpen} label={t('inventory.filters')}>
        <div className="grid gap-3 pt-2 sm:grid-cols-2 lg:grid-cols-3">
          {choices.map(([name, label, options]) => (
            <Choose
              key={name}
              label={label}
              value={filters[name]}
              choices={options}
              onChange={(value) => onChange(name, value)}
            />
          ))}
        </div>
      </Disclosure>
      {active > 0 ? (
        <Button type="button" variant="ghost" size="sm" className="self-start" onClick={onClear}>
          {t('inventory.filter.clear')}
        </Button>
      ) : null}
    </div>
  );
}

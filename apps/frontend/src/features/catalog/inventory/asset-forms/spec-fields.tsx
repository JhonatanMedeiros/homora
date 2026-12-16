import { Button } from '@homora/ui/button';
import { Field, FieldDescription, FieldLabel, FieldLegend, FieldSet } from '@homora/ui/field';
import { Input } from '@homora/ui/input';
import { useId } from 'react';
import type { InventoryCategory } from '@homora/contracts';
import { INVENTORY_LIMITS, type SpecValue } from '@homora/shared';
import { t } from '@/i18n/index';
import { specRows } from './asset-draft';
import { fieldLabel } from '../labels';

type RowProps = {
  spec: SpecValue;
  kept: boolean;
  custom: boolean;
  onChange: (spec: SpecValue) => void;
  onRemove: () => void;
};

function SpecRow({ spec, kept, custom, onChange, onRemove }: RowProps) {
  const id = useId();
  const name = fieldLabel(spec) || t('inventory.spec.value');
  return (
    <Field>
      {custom ? (
        <div className="grid grid-cols-[1fr_6rem] gap-2">
          <Input
            aria-label={t('inventory.spec.name')}
            placeholder={t('inventory.spec.name')}
            maxLength={INVENTORY_LIMITS.specLabel}
            value={spec.label}
            onChange={(event) => onChange({ ...spec, label: event.target.value })}
          />
          <Input
            aria-label={t('inventory.spec.unit')}
            placeholder={t('inventory.spec.unit')}
            maxLength={INVENTORY_LIMITS.specUnit}
            value={spec.unit}
            onChange={(event) => onChange({ ...spec, unit: event.target.value })}
          />
        </div>
      ) : (
        <FieldLabel htmlFor={id}>{spec.unit ? `${name} (${spec.unit})` : name}</FieldLabel>
      )}
      <div className="flex gap-2">
        <Input
          id={id}
          aria-label={custom ? t('inventory.spec.valueOf', { name }) : undefined}
          maxLength={INVENTORY_LIMITS.specValue}
          value={spec.value}
          onChange={(event) => onChange({ ...spec, value: event.target.value })}
        />
        {kept ? (
          <Button
            type="button"
            variant="ghost"
            aria-label={t('inventory.spec.removeNamed', { name })}
            onClick={onRemove}
          >
            {t('inventory.remove')}
          </Button>
        ) : null}
      </div>
      {kept && !custom ? <FieldDescription>{t('inventory.spec.kept')}</FieldDescription> : null}
    </Field>
  );
}

export function SpecFields({
  specs,
  category,
  onChange,
}: {
  specs: readonly SpecValue[];
  category: InventoryCategory | undefined;
  onChange: (specs: SpecValue[]) => void;
}) {
  const rows = specRows(specs, category);
  const replace = (spec: SpecValue) =>
    onChange(
      specs.some((item) => item.key === spec.key)
        ? specs.map((item) => (item.key === spec.key ? spec : item))
        : [...specs, spec],
    );
  const add = () => {
    let index = 1;
    while (rows.some((row) => row.spec.key === `custom-${index}`)) index++;
    onChange([...specs, { key: `custom-${index}`, label: '', unit: '', value: '' }]);
  };
  return (
    <FieldSet>
      <FieldLegend>{t('inventory.specs')}</FieldLegend>
      {rows.map(({ spec, inTemplate }) => (
        <SpecRow
          key={spec.key}
          spec={spec}
          kept={!inTemplate}
          custom={!inTemplate && spec.key.startsWith('custom-')}
          onChange={replace}
          onRemove={() => onChange(specs.filter((item) => item.key !== spec.key))}
        />
      ))}
      <Button type="button" variant="outline" size="sm" className="self-start" onClick={add}>
        {t('inventory.spec.add')}
      </Button>
    </FieldSet>
  );
}

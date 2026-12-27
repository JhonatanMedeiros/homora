import { Field, FieldLabel } from '@homora/ui/field';
import { Input } from '@homora/ui/input';
import { Textarea } from '@homora/ui/textarea';
import { useId } from 'react';
import { inventoryCategories } from '@homora/contracts';
import { INVENTORY_LIMITS } from '@homora/shared';
import { FormSelect, FormSelectOption } from '@/components/form-select';
import { useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n';
import { categoryName } from '../labels';
import type { DeviceDraft, SetDraft } from './device-draft';

/** Name, category and notes, which equipment already in the inventory keeps as they are. */
export function RecordOfDevice({
  draft,
  set,
  withCategory,
}: {
  draft: DeviceDraft;
  set: SetDraft;
  withCategory: boolean;
}) {
  const id = useId();
  const categories = useApiQuery(inventoryCategories.list).data?.categories ?? [];
  return (
    <>
      <Field>
        <FieldLabel htmlFor={`${id}-name`}>{t('netdev.name')}</FieldLabel>
        <Input
          id={`${id}-name`}
          required
          maxLength={INVENTORY_LIMITS.name}
          value={draft.name}
          onChange={(event) => set('name', event.target.value)}
        />
      </Field>
      {withCategory ? (
        <Field>
          <FieldLabel htmlFor={`${id}-category`}>{t('netdev.category')}</FieldLabel>
          <FormSelect
            id={`${id}-category`}
            value={draft.categoryUid}
            onChange={(event) => set('categoryUid', event.target.value)}
          >
            {categories
              .filter((item) => item.kind === 'equipment')
              .map((item) => (
                <FormSelectOption key={item.uid} value={item.uid}>
                  {categoryName(item)}
                </FormSelectOption>
              ))}
          </FormSelect>
        </Field>
      ) : null}
      <Field>
        <FieldLabel htmlFor={`${id}-notes`}>{t('netdev.notes')}</FieldLabel>
        <Textarea
          id={`${id}-notes`}
          maxLength={INVENTORY_LIMITS.notes}
          value={draft.notes}
          onChange={(event) => set('notes', event.target.value)}
        />
      </Field>
    </>
  );
}

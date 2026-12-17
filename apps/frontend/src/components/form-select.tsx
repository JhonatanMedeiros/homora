import type { ComponentProps } from 'react';
import { FormSelect as BaseFormSelect, FormSelectOption } from '@homora/ui/form-select';
import { t } from '@/i18n/index';

/** Frontend FormSelect with localized search defaults applied automatically. */
export function FormSelect({
  searchPlaceholder = t('common.searchOptions'),
  emptyLabel = t('common.noOptions'),
  ...props
}: ComponentProps<typeof BaseFormSelect>) {
  return (
    <BaseFormSelect searchPlaceholder={searchPlaceholder} emptyLabel={emptyLabel} {...props} />
  );
}

export { FormSelectOption };

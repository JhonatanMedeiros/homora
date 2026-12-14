import { KNOWLEDGE_CAUSES } from '@homora/shared';
import type { ResolutionFields } from '@homora/contracts';
import { Field, FieldLabel } from '@homora/ui/field';
import { FormSelect, FormSelectOption } from '@/components/form-select';
import { t } from '@/i18n';

export function CauseField({
  value,
  onChange,
}: {
  value: ResolutionFields['cause'];
  onChange: (cause: ResolutionFields['cause']) => void;
}) {
  return (
    <Field>
      <FieldLabel htmlFor="resolution-cause">{t('knowledge.cause')}</FieldLabel>
      <FormSelect
        id="resolution-cause"
        value={value}
        onChange={(event) => {
          const cause = KNOWLEDGE_CAUSES.find((item) => item === event.target.value);
          if (cause) onChange(cause);
        }}
      >
        {KNOWLEDGE_CAUSES.map((cause) => (
          <FormSelectOption key={cause} value={cause}>
            {t(`knowledge.cause.${cause}`)}
          </FormSelectOption>
        ))}
      </FormSelect>
    </Field>
  );
}

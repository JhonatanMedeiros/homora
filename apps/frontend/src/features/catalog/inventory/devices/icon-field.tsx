import { Button } from '@homora/ui/button';
import { Field, FieldLabel } from '@homora/ui/field';
import { X } from 'lucide-react';
import { ServiceIcon } from '@/components/service-icon';
import { t } from '@/i18n';
import { IconPicker } from '../../icon-picker';

export function IconField({
  name,
  value,
  onChange,
}: {
  name: string;
  value: string;
  onChange: (icon: string) => void;
}) {
  return (
    <Field>
      <FieldLabel>{t('netdev.icon')}</FieldLabel>
      <div className="flex flex-wrap items-center gap-2">
        <span className="grid size-9 shrink-0 place-items-center rounded-md border">
          {value ? (
            <ServiceIcon icon={value} name={name} />
          ) : (
            <span className="sr-only">{t('netdev.noIcon')}</span>
          )}
        </span>
        <IconPicker builtinOnly value={value} onChange={onChange} />
        {value ? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={t('netdev.removeIcon')}
            onClick={() => onChange('')}
          >
            <X />
          </Button>
        ) : null}
      </div>
    </Field>
  );
}

import { services } from '@homora/contracts';
import { Field, FieldDescription, FieldLabel } from '@homora/ui/field';
import { FormSelect, FormSelectOption } from '@/components/form-select';
import { t } from '@/i18n';
import { useApiQuery } from '@/lib/server-state';
import type { HeartbeatFormValues } from './use-heartbeat-form-values';

export function HeartbeatServiceField({ values }: { values: HeartbeatFormValues }) {
  const query = useApiQuery(services.list);
  const missing =
    values.serviceId && !query.data?.some((service) => String(service.id) === values.serviceId);
  return (
    <Field>
      <FieldLabel htmlFor="heartbeat-service">{t('heartbeat.service')}</FieldLabel>
      <FormSelect
        id="heartbeat-service"
        value={values.serviceId}
        onChange={(event) => values.setServiceId(event.target.value)}
        disabled={query.isLoading}
      >
        <FormSelectOption value="">{t('heartbeat.serviceNone')}</FormSelectOption>
        {missing && (
          <FormSelectOption value={values.serviceId}>
            {t('heartbeat.serviceMissing')}
          </FormSelectOption>
        )}
        {query.data?.map((service) => (
          <FormSelectOption key={service.id} value={String(service.id)}>
            {service.name} · {service.category}
          </FormSelectOption>
        ))}
      </FormSelect>
      <FieldDescription>{t('heartbeat.serviceHint')}</FieldDescription>
      {query.isError && (
        <p role="alert" className="text-sm text-destructive">
          {t('heartbeat.serviceLoadFailed')}
        </p>
      )}
    </Field>
  );
}

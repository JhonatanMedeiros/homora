import { useState, type FormEvent } from 'react';
import { capacity, probes, services, type ResponseOf } from '@homora/contracts';
import { Button } from '@homora/ui/button';
import { Field, FieldDescription, FieldLabel } from '@homora/ui/field';
import { FormSelect, FormSelectOption } from '@homora/ui/form-select';
import { api } from '@/lib/api-client';
import { invalidate, useApiQuery } from '@/lib/server-state';
import { formatDateTime, getLocale, t } from '@/i18n/index';

type Series = ResponseOf<typeof capacity.list>['series'][number];

function useCapacityMaintenance(item: Series, onError: () => void) {
  const serviceList = useApiQuery(services.list);
  const probeList = useApiQuery(probes.list);
  const [selected, setSelected] = useState(item.maintenanceServiceId?.toString() ?? '');
  const [busy, setBusy] = useState(false);
  const monitors = [...(serviceList.data ?? []), ...(probeList.data ?? [])];
  const missingSelection =
    selected !== '' && !monitors.some((monitor) => String(monitor.id) === selected);
  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      await api.request(capacity.bindMaintenance, {
        params: { id: item.id },
        body: { serviceId: selected ? Number(selected) : null },
      });
      await invalidate(capacity.list);
    } catch {
      onError();
    } finally {
      setBusy(false);
    }
  }
  return { serviceList, probeList, selected, setSelected, busy, monitors, missingSelection, save };
}
export function CapacityMaintenance({ item, onError }: { item: Series; onError: () => void }) {
  const { serviceList, probeList, selected, setSelected, busy, monitors, missingSelection, save } =
    useCapacityMaintenance(item, onError);
  return (
    <form onSubmit={(event) => void save(event)} className="flex flex-col gap-3">
      <Field>
        <FieldLabel htmlFor={`maintenance-${item.id}`}>
          {t('capacitySettings.maintenance')}
        </FieldLabel>
        <FormSelect
          id={`maintenance-${item.id}`}
          value={selected}
          onChange={(event) => setSelected(event.target.value)}
        >
          <FormSelectOption value="">{t('capacitySettings.maintenanceNone')}</FormSelectOption>
          {missingSelection && (
            <FormSelectOption value={selected}>
              {t('capacitySettings.maintenanceMissingOption')}
            </FormSelectOption>
          )}
          {monitors.map((monitor) => (
            <FormSelectOption key={monitor.id} value={String(monitor.id)}>
              {monitor.name}
            </FormSelectOption>
          ))}
        </FormSelect>
        <FieldDescription>{t('capacitySettings.maintenanceHint')}</FieldDescription>
      </Field>
      {(serviceList.isError || probeList.isError) && (
        <p role="alert">{t('capacitySettings.maintenanceLoadError')}</p>
      )}
      {item.maintenanceStatus === 'active' && (
        <p role="status">{t('capacitySettings.maintenanceActive')}</p>
      )}
      {item.maintenanceStatus === 'missing' && (
        <p role="alert">{t('capacitySettings.maintenanceMissing')}</p>
      )}
      <Button
        type="submit"
        variant="outline"
        size="sm"
        className="w-fit"
        disabled={busy || missingSelection || serviceList.isPending || probeList.isPending}
      >
        {t('capacitySettings.maintenanceSave')}
      </Button>
    </form>
  );
}

const level = (value: 'normal' | 'attention' | 'critical') =>
  t(
    value === 'normal'
      ? 'capacity.normal'
      : value === 'attention'
        ? 'capacity.attention'
        : 'capacity.critical',
  );
function SuppressedEvents({ id }: { id: string }) {
  const events = useApiQuery(capacity.maintenanceEvents, { params: { id } });
  if (events.isPending) return <p role="status">{t('capacity.loading')}</p>;
  if (events.isError || !events.data) return <p role="alert">{t('capacity.error')}</p>;
  if (events.data.events.length === 0) return <p>{t('capacitySettings.suppressedEmpty')}</p>;
  return (
    <ul className="flex flex-col gap-1 text-sm">
      {events.data.events.map((event) => (
        <li key={event.id}>
          {formatDateTime(event.observedAt)}: {level(event.previousSeverity)} →{' '}
          {level(event.severity)} (
          {new Intl.NumberFormat(getLocale(), { maximumFractionDigits: 1 }).format(event.value)}%)
        </li>
      ))}
    </ul>
  );
}

export function CapacitySuppressedEvents({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  return (
    <details onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary className="cursor-pointer py-3 text-sm font-medium">
        {t('capacitySettings.suppressedEvents')}
      </summary>
      {open && <SuppressedEvents id={id} />}
    </details>
  );
}

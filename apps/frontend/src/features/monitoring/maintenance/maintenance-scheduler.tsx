import { useRef, useState } from 'react';
import type { Service } from '@homora/shared';
import { CalendarPlus } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { Field, FieldLabel } from '@homora/ui/field';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@homora/ui/select';
import { t } from '@/i18n/index';
import { MaintenanceDialog } from './maintenance-dialog';
import { MaintenanceQuickPresets } from './maintenance-quick-presets';

/** Picks a service and opens the dialog that schedules a window for it. */
export function MaintenanceScheduler({
  services,
  onScheduled,
}: {
  services: Service[];
  onScheduled: () => void;
}) {
  const trigger = useRef<HTMLButtonElement>(null);
  const [serviceId, setServiceId] = useState<number | null>(null);
  const [scheduling, setScheduling] = useState(false);
  const service = services.find((item) => item.id === serviceId);
  return (
    <>
      <form
        className="flex flex-col sm:flex-row sm:items-end gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (service) setScheduling(true);
        }}
      >
        <Field className="w-full sm:w-auto sm:flex-1">
          <FieldLabel htmlFor="maintenance-service">{t('maintview.choose')}</FieldLabel>
          <Select
            value={serviceId === null ? '' : String(serviceId)}
            onValueChange={(value) => setServiceId(Number(value))}
          >
            <SelectTrigger id="maintenance-service" className="w-full pointer-coarse:min-h-11">
              <SelectValue placeholder={t('maintview.choosePlaceholder')} />
            </SelectTrigger>
            <SelectContent>
              {[...services]
                .sort((a, b) => a.name.localeCompare(b.name))
                .map((item) => (
                  <SelectItem key={item.id} value={String(item.id)}>
                    {item.name}
                  </SelectItem>
                ))}
            </SelectContent>
          </Select>
        </Field>
        <Button
          ref={trigger}
          type="submit"
          disabled={!service}
          className="max-sm:w-full pointer-coarse:min-h-11"
        >
          <CalendarPlus aria-hidden="true" />
          {t('maintview.schedule')}
        </Button>
      </form>
      {service && <MaintenanceQuickPresets service={service} onScheduled={onScheduled} />}
      {service && scheduling && (
        <MaintenanceDialog
          open
          serviceId={service.id}
          serviceName={service.name}
          services={services}
          onOpenChange={setScheduling}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            trigger.current?.focus();
          }}
          onScheduled={onScheduled}
        />
      )}
    </>
  );
}

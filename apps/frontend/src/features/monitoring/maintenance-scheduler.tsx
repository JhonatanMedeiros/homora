import { useState } from 'react';
import type { Service } from '@homora/shared';
import { CalendarPlus } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { Field, FieldLabel } from '@homora/ui/field';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@homora/ui/select';
import { t } from '@/i18n';
import { MaintenanceDialog } from './maintenance-dialog';

/** Picks a service and opens the dialog that schedules a window for it. */
export function MaintenanceScheduler({
  services,
  onScheduled,
}: {
  services: Service[];
  onScheduled: () => void;
}) {
  const [serviceId, setServiceId] = useState<number | null>(null);
  const [scheduling, setScheduling] = useState(false);
  const service = services.find((item) => item.id === serviceId);
  return (
    <>
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (service) setScheduling(true);
        }}
      >
        <Field className="w-full sm:w-72">
          <FieldLabel htmlFor="maintenance-service">{t('maintview.choose')}</FieldLabel>
          <Select
            value={serviceId === null ? '' : String(serviceId)}
            onValueChange={(value) => setServiceId(Number(value))}
          >
            <SelectTrigger id="maintenance-service" className="w-full pointer-coarse:min-h-11">
              <SelectValue placeholder={t('maintview.choosePlaceholder')} />
            </SelectTrigger>
            <SelectContent>
              {services.map((item) => (
                <SelectItem key={item.id} value={String(item.id)}>
                  {item.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Button type="submit" disabled={!service} className="max-sm:w-full pointer-coarse:min-h-11">
          <CalendarPlus aria-hidden="true" />
          {t('maintview.schedule')}
        </Button>
      </form>
      {service && scheduling && (
        <MaintenanceDialog
          open
          serviceId={service.id}
          serviceName={service.name}
          services={services}
          onOpenChange={setScheduling}
          onScheduled={onScheduled}
        />
      )}
    </>
  );
}

import { MAINTENANCE_NOTE_MAX, type Service } from '@homora/shared';
import { FormError } from '@/components/form-error';
import { Button } from '@homora/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@homora/ui/dialog';
import { Field, FieldGroup, FieldLabel, FieldDescription } from '@homora/ui/field';
import { Input } from '@homora/ui/input';
import { Spinner } from '@homora/ui/spinner';
import { dates, t } from '@/i18n/index';
import { MaintenanceReview } from './maintenance-review';
import { useMaintenanceForm } from './use-maintenance-form';

export function MaintenanceDialog({
  open,
  serviceId,
  serviceName,
  services,
  onOpenChange,
  onScheduled,
  onCloseAutoFocus,
}: {
  open: boolean;
  serviceId: number;
  serviceName: string;
  services?: Pick<Service, 'id' | 'name'>[];
  onOpenChange: (open: boolean) => void;
  onScheduled: () => void;
  onCloseAutoFocus?: (event: Event) => void;
}) {
  const { start, setStart, end, setEnd, note, setNote, error, saving, submit, startsAt, endsAt } =
    useMaintenanceForm({ serviceId, onScheduled, onOpenChange });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent onCloseAutoFocus={onCloseAutoFocus} className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t('maint.dialog.title')}</DialogTitle>
          <DialogDescription>
            {t('maint.dialog.description', { name: serviceName })}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={(event) => void submit(event)} className="flex flex-col gap-5">
          <FieldGroup className="grid gap-4 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="maintenance-start">{t('maint.start')}</FieldLabel>
              <Input
                id="maintenance-start"
                type="datetime-local"
                required
                value={start}
                onChange={(event) => setStart(event.target.value)}
              />
              <FieldDescription>{t('maint.timesIn', { zone: dates().zone() })}</FieldDescription>
            </Field>
            <Field>
              <FieldLabel htmlFor="maintenance-end">{t('maint.finish')}</FieldLabel>
              <Input
                id="maintenance-end"
                type="datetime-local"
                required
                value={end}
                onChange={(event) => setEnd(event.target.value)}
              />
            </Field>
            <Field className="sm:col-span-2">
              <FieldLabel htmlFor="maintenance-note">{t('maint.note')}</FieldLabel>
              <Input
                id="maintenance-note"
                maxLength={MAINTENANCE_NOTE_MAX}
                autoComplete="off"
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder={t('maint.notePlaceholder')}
              />
            </Field>
          </FieldGroup>
          <MaintenanceReview
            serviceId={serviceId}
            services={services}
            startsAt={startsAt}
            endsAt={endsAt}
          />
          <FormError>{error}</FormError>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" disabled={saving}>
              {saving && <Spinner />}
              {saving ? t('maint.saving') : t('maint.save')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

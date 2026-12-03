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
import { Spinner } from '@homora/ui/spinner';
import { t } from '@/i18n';
import { REPORT_PHASES, reportIncident } from './incident-updates-model';
import { UpdateFields } from './update-fields';
import { useUpdateSubmit } from './use-update-submit';

type Props = { serviceId: number; serviceName: string; onReported: () => void };

function ReportForm({
  serviceId,
  serviceName,
  onReported,
  onClose,
}: Props & { onClose: () => void }) {
  const form = useUpdateSubmit(
    (draft) => reportIncident(serviceId, draft),
    { done: t('incident.report.done'), error: t('incident.report.error') },
    () => {
      onReported();
      onClose();
    },
  );
  return (
    <>
      <DialogHeader>
        <DialogTitle>{t('incident.report.title')}</DialogTitle>
        <DialogDescription>{`${serviceName} · ${t('incident.report.description')}`}</DialogDescription>
      </DialogHeader>
      <form onSubmit={form.onSubmit} className="flex flex-col gap-5">
        <UpdateFields
          idPrefix="incident-report"
          draft={form.draft}
          phases={REPORT_PHASES}
          onChange={form.setDraft}
        />
        <FormError>{form.error}</FormError>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" disabled={form.blocked}>
            {form.saving && <Spinner />}
            {form.saving ? t('incident.report.saving') : t('incident.report.save')}
          </Button>
        </DialogFooter>
      </form>
    </>
  );
}

/**
 * Opens a manual incident on a card or probe with its first update (ADR 0044). It stays mounted
 * so that closing it returns focus to the button that opened it; the form starts empty each time.
 */
export function ReportIncidentDialog({
  open,
  onOpenChange,
  ...props
}: Props & { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <ReportForm {...props} onClose={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

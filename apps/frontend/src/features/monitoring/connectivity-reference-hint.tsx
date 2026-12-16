import { Button } from '@homora/ui/button';
import { t } from '@/i18n';
import { systemicFailureWithoutReference, type FailureReading } from './connectivity-hint';

/** Shown when most checks fail alike and the operator has not marked a reference (ADR 0059). */
export function ConnectivityReferenceHint({
  statuses,
  probes,
  onChoose,
}: {
  statuses: Record<number, FailureReading | undefined>;
  probes: readonly { connectivityReference?: boolean }[] | null;
  onChoose: () => void;
}) {
  if (!systemicFailureWithoutReference(statuses, probes)) return null;
  return (
    <div className="flex flex-col gap-3 rounded-lg border bg-card px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between">
      <p className="max-w-[65ch]">{t('probes.reference.systemic')}</p>
      <Button type="button" variant="outline" className="min-h-11 shrink-0" onClick={onChoose}>
        {t('probes.reference.choose')}
      </Button>
    </div>
  );
}

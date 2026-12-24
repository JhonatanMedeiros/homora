import { StatusLight } from '@/components/status-light';
import { t } from '@/i18n/index';
import { percent } from './capacity-state';

const clamp = (value: number) => Math.min(100, Math.max(0, value || 0));

/** A picture of the limits; the same numbers are in the fields below, so it stays hidden from readers. */
export function CapacityZones({
  attention,
  critical,
  usage,
}: {
  attention: number;
  critical: number;
  usage: number | null;
}) {
  const from = clamp(attention);
  const to = Math.max(from, clamp(critical));
  return (
    <div className="flex flex-col gap-2">
      <div aria-hidden="true" className="relative">
        <div className="flex h-3 overflow-hidden rounded-full">
          <span className="bg-success/25" style={{ width: `${from}%` }} />
          <span className="bg-warning/35" style={{ width: `${to - from}%` }} />
          <span className="bg-destructive/35" style={{ width: `${100 - to}%` }} />
        </div>
        {usage !== null && (
          <span
            className="absolute -top-1 h-5 w-0.5 -translate-x-1/2 bg-foreground"
            style={{ left: `${clamp(usage)}%` }}
          />
        )}
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
        <StatusLight state="available" label={t('capacity.normal')} />
        <StatusLight state="degraded" label={t('capacity.attention')} />
        <StatusLight state="unavailable" label={t('capacity.critical')} />
        {usage !== null && (
          <span className="text-muted-foreground">
            {t('capacitySettings.currentUsage', { value: percent(usage) })}
          </span>
        )}
      </div>
    </div>
  );
}

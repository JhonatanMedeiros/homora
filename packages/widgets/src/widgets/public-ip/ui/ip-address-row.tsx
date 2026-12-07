import { Check, Copy } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { useWidgetHost } from '../../../ui/host.js';
import { maskIpAddress } from '../ip.js';

export function IpAddressRow({
  label,
  value,
  family,
  masked,
  unavailable,
  copied,
  onCopy,
}: {
  label: string;
  value: string | null;
  family: 'ipv4' | 'ipv6';
  masked: boolean;
  unavailable: boolean;
  copied: boolean;
  onCopy: (ip: string) => void;
}) {
  const { t } = useWidgetHost();
  const copyLabel = family === 'ipv4' ? t('publicIpWidget.copyIpv4') : t('publicIpWidget.copyIpv6');
  const hiddenLabel =
    family === 'ipv4' ? t('publicIpWidget.hiddenIpv4') : t('publicIpWidget.hiddenIpv6');

  return (
    <div className="flex min-w-0 items-center justify-between gap-2 rounded-md border bg-card/50 px-2.5 py-2">
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
          {label}
        </span>
        {value === null || unavailable ? (
          <span className="text-sm text-muted-foreground">{t('publicIpWidget.unavailable')}</span>
        ) : masked ? (
          <span
            className="font-mono text-sm tracking-wider text-muted-foreground"
            aria-label={hiddenLabel}
          >
            {maskIpAddress(family)}
          </span>
        ) : (
          <span className="min-w-0 break-all font-mono text-sm font-medium tabular-nums">
            {value}
          </span>
        )}
      </div>
      {value !== null && !unavailable && (
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="shrink-0"
          aria-label={copied ? t('publicIpWidget.copied') : copyLabel}
          onClick={() => onCopy(value)}
        >
          {copied ? (
            <Check aria-hidden="true" className="size-3.5 text-accent-text" />
          ) : (
            <Copy aria-hidden="true" className="size-3.5" />
          )}
        </Button>
      )}
    </div>
  );
}

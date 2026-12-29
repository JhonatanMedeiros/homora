import { useEffect, useRef, useState } from 'react';
import { Eye, EyeOff, RefreshCw } from 'lucide-react';
import { Badge } from '@homora/ui/badge';
import { Button } from '@homora/ui/button';
import { useWidgetHost, shownFields } from '../../../ui/host.js';
import type { PublicIpConfig } from '../definition.js';
import { IpAddressRow } from './ip-address-row.js';
import type { PublicIpReading } from './use-public-ip-reading.js';

/** The addresses as read: masked until revealed, with a button that copies each one. */
export function PublicIpReady({
  config,
  reading,
}: {
  config: PublicIpConfig;
  reading: Extract<PublicIpReading, { status: 'ready' }>;
}) {
  const { t, dates } = useWidgetHost();
  const [revealed, setRevealed] = useState(!config.maskByDefault);
  const [maskByDefault, setMaskByDefault] = useState(config.maskByDefault);
  const [copiedFamily, setCopiedFamily] = useState<'ipv4' | 'ipv6' | null>(null);
  const copyTimerRef = useRef<number | undefined>(undefined);
  if (maskByDefault !== config.maskByDefault) {
    setMaskByDefault(config.maskByDefault);
    setRevealed(!config.maskByDefault);
  }

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== undefined) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleCopy = async (family: 'ipv4' | 'ipv6', value: string) => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
      }
      setCopiedFamily(family);
      if (copyTimerRef.current !== undefined) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => setCopiedFamily(null), 2000);
    } catch {
      // Ignore clipboard write errors in restricted contexts.
    }
  };

  const { data, stale, refreshing, refresh } = reading;
  const showIpv4 = config.addressFamily === 'ipv4' || config.addressFamily === 'both';
  const showIpv6 = config.addressFamily === 'ipv6' || config.addressFamily === 'both';
  const hasAnyIp = (showIpv4 && data.ipv4 !== null) || (showIpv6 && data.ipv6 !== null);
  const masked = !revealed;
  const shows = shownFields(config);

  const formattedTime = dates.format(data.fetchedAt, { timeStyle: 'short' });

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="flex min-w-0 items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          {shows('provider') && (
            <Badge variant="secondary" className="max-w-full truncate font-normal">
              {config.provider}
            </Badge>
          )}
          {stale && (
            <span role="status" className="text-xs text-muted-foreground">
              {t('publicIpWidget.stale')}
            </span>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {hasAnyIp && (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-pressed={revealed}
              aria-label={revealed ? t('publicIpWidget.hide') : t('publicIpWidget.reveal')}
              onClick={() => setRevealed((prev) => !prev)}
            >
              {revealed ? (
                <EyeOff aria-hidden="true" className="size-3.5" />
              ) : (
                <Eye aria-hidden="true" className="size-3.5" />
              )}
            </Button>
          )}
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            disabled={refreshing}
            aria-label={t('publicIpWidget.refresh')}
            onClick={refresh}
          >
            <RefreshCw
              aria-hidden="true"
              className={
                refreshing ? 'size-3.5 animate-spin motion-reduce:animate-none' : 'size-3.5'
              }
            />
          </Button>
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-1.5">
        {showIpv4 && (
          <IpAddressRow
            label={t('publicIpWidget.family.ipv4')}
            value={data.ipv4}
            family="ipv4"
            masked={masked}
            unavailable={data.ipv4 === null}
            copied={copiedFamily === 'ipv4'}
            onCopy={(ip) => void handleCopy('ipv4', ip)}
          />
        )}
        {showIpv6 && (
          <IpAddressRow
            label={t('publicIpWidget.family.ipv6')}
            value={data.ipv6}
            family="ipv6"
            masked={masked}
            unavailable={data.ipv6Unavailable || data.ipv6 === null}
            copied={copiedFamily === 'ipv6'}
            onCopy={(ip) => void handleCopy('ipv6', ip)}
          />
        )}
      </div>

      {shows('lastChecked') && (
        <p className="truncate text-[11px] text-muted-foreground">
          <time dateTime={new Date(data.fetchedAt).toISOString()}>
            {t('publicIpWidget.lastChecked', { time: formattedTime })}
          </time>
        </p>
      )}
    </div>
  );
}

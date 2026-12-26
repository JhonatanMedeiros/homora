import { Link } from 'react-router';
import { cn } from '@homora/ui/lib/utils';
import { DeviceArt } from '@/components/device-art';
import { internetStateText, type InternetStatus } from '@/features/monitoring/network/index';
import { t } from '@/i18n';

/** What the references say, standing apart while nobody has said where the internet enters. */
export function InternetNode({
  status,
  className,
  style,
}: {
  status: InternetStatus;
  className?: string;
  style?: React.CSSProperties;
}) {
  const state = internetStateText(status.state);
  return (
    <Link
      to="/network/internet"
      title={`${t('network.internet')} · ${state}`}
      className={cn(
        'flex min-h-11 items-center gap-2 rounded-lg border border-dashed bg-card px-2 text-sm outline-none hover:border-primary focus-visible:ring-2 focus-visible:ring-ring',
        className,
      )}
      style={style}
    >
      <DeviceArt kind="internet" className="size-7 shrink-0" />
      <span className="flex min-w-0 flex-col leading-tight">
        <span className="truncate font-medium">{t('network.internet')}</span>
        <span className="truncate text-xs text-muted-foreground">{state}</span>
      </span>
    </Link>
  );
}

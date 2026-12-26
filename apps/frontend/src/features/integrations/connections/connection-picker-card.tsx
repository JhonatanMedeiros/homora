import { Badge } from '@homora/ui/badge';
import { Button } from '@homora/ui/button';
import { MaturityBadge, type Maturity } from '@/components/maturity-badge';
import { t } from '@/i18n/index';
import { ConnectionMark } from './connection-mark';
import type { Kind } from './connection-model';

const MATURITY: Partial<Record<Kind, Maturity>> = {
  'adguard-home': 'experimental',
  beszel: 'experimental',
  frigate: 'experimental',
  healthchecks: 'experimental',
  'home-assistant': 'experimental',
  jellyfin: 'experimental',
  netbird: 'experimental',
  'pi-hole': 'beta',
  portainer: 'experimental',
  'speedtest-tracker': 'experimental',
};

type Props = {
  type: Kind;
  name: string;
  description: string;
  count: number;
  onPick: (type: Kind) => void;
};

export function ConnectionPickerCard({ type, name, description, count, onPick }: Props) {
  const maturity = MATURITY[type];
  return (
    <li className="flex min-w-0">
      <Button
        type="button"
        variant="outline"
        onClick={() => onPick(type)}
        className="h-auto w-full min-w-0 justify-start gap-3 p-3 text-left whitespace-normal hover:border-primary/60"
      >
        <ConnectionMark type={type} />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1 font-medium">
            <span>{name}</span>
            {maturity && <MaturityBadge maturity={maturity} />}
          </span>
          {description && (
            <span className="line-clamp-2 text-xs font-normal text-muted-foreground">
              {description}
            </span>
          )}
        </span>
        {count > 0 ? (
          <Badge variant="success" className="shrink-0 font-mono text-[11px]">
            {t('connections.connectedCount', { count })}
          </Badge>
        ) : (
          <Badge variant="outline" className="shrink-0 text-[11px] text-muted-foreground">
            {t('connections.availableBadge')}
          </Badge>
        )}
      </Button>
    </li>
  );
}

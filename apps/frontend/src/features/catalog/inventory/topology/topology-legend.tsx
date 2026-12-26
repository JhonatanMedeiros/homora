import { cn } from '@homora/ui/lib/utils';
import { t } from '@/i18n';

const LEGEND = [
  ['topo.legend.reported', undefined, 'stroke-muted-foreground'],
  ['topo.legend.manual', '7 5', 'stroke-muted-foreground'],
  ['topo.legend.derived', '2 4', 'stroke-muted-foreground'],
  ['topo.legend.conflict', undefined, 'stroke-destructive'],
] as const;

const BAND_LEGEND = [
  ['topo.legend.down', 'bg-accent-text'],
  ['topo.legend.up', 'bg-info'],
] as const;

export function Legend({ rated = false }: { rated?: boolean }) {
  return (
    <ul aria-label={t('topo.legend')} className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
      {rated ? (
        <>
          {BAND_LEGEND.map(([label, color]) => (
            <li key={label} className="flex items-center gap-2 text-muted-foreground">
              <span aria-hidden="true" className={cn('h-1.5 w-7 rounded-full', color)} />
              {t(label)}
            </li>
          ))}
          <li className="text-muted-foreground">{t('topo.legend.width')}</li>
        </>
      ) : null}
      {LEGEND.map(([label, dash, color]) => (
        <li key={label} className="flex items-center gap-2 text-muted-foreground">
          <svg aria-hidden="true" width="28" height="8">
            <line
              x1="0"
              y1="4"
              x2="28"
              y2="4"
              strokeWidth="2"
              strokeDasharray={dash}
              className={color}
            />
          </svg>
          {t(label)}
        </li>
      ))}
    </ul>
  );
}

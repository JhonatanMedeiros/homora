import { Button } from '@homora/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@homora/ui/card';
import { cn } from '@homora/ui/lib/utils';
import type { WindowState } from '@/features/monitoring/status-summary';
import { STATE_COLOR, STATE_LABEL, STATE_ORDER } from '@/features/workspace/states';
import { t } from '@/i18n';

export type Window = { id: number; name: string; state: WindowState };

/** Past this, the grid stops growing and says how many more there are. */
const MAX_WINDOWS = 80;

/** Distinct geometric shapes per state so status never relies on color alone. */
function WindowGlyph({ state, compact = false }: { state: WindowState; compact?: boolean }) {
  const base = compact ? 'size-2.5' : 'size-3.5';
  if (state === 'down') {
    return <span aria-hidden="true" className={cn('block rounded-full', base, STATE_COLOR.down)} />;
  }
  if (state === 'degraded') {
    return (
      <span
        aria-hidden="true"
        className={cn(
          'block rotate-45 rounded-[2px]',
          compact ? 'size-2' : 'size-2.5',
          STATE_COLOR.degraded,
        )}
      />
    );
  }
  if (state === 'maintenance') {
    return (
      <span
        aria-hidden="true"
        className={cn(
          'block rounded-[2px]',
          compact ? 'h-1.5 w-2.5' : 'h-2 w-3.5',
          STATE_COLOR.maintenance,
        )}
      />
    );
  }
  if (state === 'unknown') {
    return (
      <span
        aria-hidden="true"
        className={cn('block rounded-[2px] border-2 border-muted-foreground', base)}
      />
    );
  }
  return <span aria-hidden="true" className={cn('block rounded-[2px]', base, STATE_COLOR.ok)} />;
}

/** All services at a glance: one architectural window each, distinct by both shape and color. */
export function ServiceWindows({
  windows,
  selectedId,
  onSelect,
  className,
}: {
  windows: Window[];
  selectedId?: number;
  onSelect: (id: number) => void;
  className?: string;
}) {
  if (windows.length === 0) return null;
  // Problems first, so the windows that matter are found without reading them all.
  const ordered = [...windows].sort(
    (a, b) => STATE_ORDER.indexOf(a.state) - STATE_ORDER.indexOf(b.state),
  );
  const presentStates = STATE_ORDER.filter((state) => ordered.some((item) => item.state === state));
  return (
    <Card className={cn('gap-2.5', className)}>
      <CardHeader>
        <CardTitle className="text-sm">
          <h2 className="text-sm">{t('panel.windows')}</h2>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <ul className="m-0 flex list-none flex-wrap gap-0.5 p-0">
          {ordered.slice(0, MAX_WINDOWS).map((item) => {
            const label = t('panel.window', {
              name: item.name,
              state: t(STATE_LABEL[item.state]),
            });
            const on = selectedId === item.id;
            return (
              <li key={item.id}>
                <Button
                  variant="ghost"
                  type="button"
                  onClick={() => onSelect(item.id)}
                  aria-label={label}
                  aria-pressed={on}
                  title={label}
                  className="h-auto p-0 whitespace-normal font-normal grid size-7 place-items-center rounded-md outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring aria-pressed:bg-accent aria-pressed:ring-1 aria-pressed:ring-primary pointer-coarse:size-11"
                >
                  <WindowGlyph state={item.state} />
                </Button>
              </li>
            );
          })}
        </ul>
        <ul
          aria-hidden="true"
          className="m-0 flex list-none flex-wrap items-center gap-x-3 gap-y-1 border-t border-border/60 pt-2 text-xs text-muted-foreground"
        >
          {presentStates.map((state) => (
            <li key={state} className="flex items-center gap-1.5">
              <WindowGlyph state={state} compact />
              <span>{t(STATE_LABEL[state])}</span>
            </li>
          ))}
        </ul>
        {ordered.length > MAX_WINDOWS && (
          <p className="text-xs text-muted-foreground">
            {t('banner.more', { count: ordered.length - MAX_WINDOWS })}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

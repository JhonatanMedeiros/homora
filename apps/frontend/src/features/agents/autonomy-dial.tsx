import { Lock } from 'lucide-react';
import { ToggleGroup, ToggleGroupItem } from '@homora/ui/toggle-group';
import type { AutoApprovalCategory } from '@homora/shared';
import { t } from '@/i18n';
import { AUTONOMY_STOPS, stopOf } from './autonomy';

/** How much of this agent's work applies on its own, in three stops. */
export function AutonomyDial({
  categories,
  disabled,
  onChoose,
}: {
  /** `null` while the policy loads. */
  categories: AutoApprovalCategory[] | null;
  disabled: boolean;
  onChoose: (next: AutoApprovalCategory[]) => void;
}) {
  const current = categories === null ? null : stopOf(categories);
  return (
    <div className="flex flex-col gap-2">
      <ToggleGroup
        type="single"
        variant="outline"
        spacing={2}
        value={current ?? ''}
        disabled={disabled}
        aria-label={t('agents.autonomy')}
        onValueChange={(value) => {
          const stop = AUTONOMY_STOPS.find((item) => item.id === value);
          if (stop) onChoose([...stop.categories]);
        }}
        className="grid w-full grid-cols-1 items-stretch sm:grid-cols-3"
      >
        {AUTONOMY_STOPS.map((stop) => (
          <ToggleGroupItem
            key={stop.id}
            value={stop.id}
            className="h-full min-h-14 pointer-coarse:h-full w-full max-w-none flex-col items-start justify-start gap-0.5 px-3 py-2.5 text-left text-sm whitespace-normal data-[state=on]:border-primary sm:min-h-16 sm:py-3"
          >
            <span className="font-medium">{t(`agents.autonomy.${stop.id}`)}</span>
            <span className="text-xs text-muted-foreground">
              {t(`agents.autonomy.${stop.id}.hint`)}
            </span>
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      {categories !== null && current === null && (
        <p className="text-sm text-muted-foreground">{t('agents.autonomy.custom')}</p>
      )}
    </div>
  );
}

/** What no stop and no switch can change. */
export function AlwaysAsks() {
  return (
    <div className="flex items-start gap-3 rounded-lg border p-3">
      <Lock aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
      <div className="flex flex-col gap-1 text-sm">
        <span className="font-medium">{t('agents.autonomy.locked')}</span>
        <span className="text-muted-foreground">{t('agents.autonomy.lockedList')}</span>
      </div>
    </div>
  );
}

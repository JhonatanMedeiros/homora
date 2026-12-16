import { Button } from '@homora/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@homora/ui/dialog';
import { newId } from '@/features/workspace/tv/ids';
import {
  conflicts,
  nextChange,
  RULE_KINDS,
  ruleSchema,
  RULES_MAX,
  type RuleKind,
  type TvRule,
} from '@/features/workspace/tv/scheduling/index';
import type { TvStoreAccess } from '@/features/workspace/tv/use-tv-store';
import { useNow } from '@/hooks/use-now';
import { formatShortDateTime, t } from '@/i18n/index';
import { RuleRow } from './rule-row';

const newRule = (kind: RuleKind): TvRule =>
  ruleSchema.parse({ id: newId(), kind, days: [0, 1, 2, 3, 4, 5, 6], from: '22:00', to: '07:00' });

/** When this browser changes profile, dims, stays silent or rests. */
export function ScheduleDialog({
  access,
  onClose,
}: {
  access: TvStoreAccess;
  onClose: () => void;
}) {
  const { schedule, profiles } = access.store;
  const overlapped = conflicts(schedule);
  const next = nextChange(schedule, useNow());
  const write = (change: (rules: TvRule[]) => TvRule[]) =>
    access.update((store) => ({ ...store, schedule: change(store.schedule) }));
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t('tvSetup.schedule.title')}</DialogTitle>
          <DialogDescription>{t('tvSetup.schedule.hint')}</DialogDescription>
        </DialogHeader>
        {next && (
          <p className="text-sm">
            {t('tvSetup.schedule.next', { time: formatShortDateTime(next.at) })}
          </p>
        )}
        <ul className="flex flex-col gap-2">
          {schedule.map((rule, index) => (
            <RuleRow
              key={rule.id}
              rule={rule}
              position={index + 1}
              profiles={profiles}
              overlapped={overlapped.has(rule.id)}
              onChange={(change) =>
                write((rules) =>
                  rules.map((item) => (item.id === rule.id ? { ...item, ...change } : item)),
                )
              }
              onRemove={() => write((rules) => rules.filter((item) => item.id !== rule.id))}
            />
          ))}
        </ul>
        {schedule.length < RULES_MAX && (
          <div className="flex flex-wrap gap-2">
            {RULE_KINDS.map((kind) => (
              <Button
                key={kind}
                type="button"
                variant="outline"
                onClick={() => write((rules) => [...rules, newRule(kind)])}
              >
                {t(`tvSetup.schedule.add.${kind}`)}
              </Button>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

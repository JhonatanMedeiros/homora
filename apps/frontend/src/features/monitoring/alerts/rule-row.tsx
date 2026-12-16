import type { AlertRoutingRule, NotificationChannel } from '@homora/contracts';
import { Badge } from '@homora/ui/badge';
import { Button } from '@homora/ui/button';
import { t } from '@/i18n';
import { selectorSummary } from './rule-editor/index';
import type { SelectorOption } from './rule-editor/index';
import { DeleteRule } from './rule-editor/index';

function RuleDetails({ rule, scope }: { rule: AlertRoutingRule; scope: string[] }) {
  return (
    <>
      {scope.length > 0 ? (
        <ul>
          {scope.map((item) => (
            <li key={item} className="text-sm text-muted-foreground">
              {item}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">{t('alertCenter.silence.any')}</p>
      )}
      {rule.schedule && (
        <p className="text-sm text-muted-foreground">
          {t('alertRules.scheduleSet')} · {rule.schedule.timeZone}
        </p>
      )}
      {rule.grouping && (
        <p className="text-sm text-muted-foreground">
          {t(`alertRules.grouping.${rule.grouping.by}`)} · {rule.grouping.windowMs / 1000} s
        </p>
      )}
      {!!rule.followUps?.length && (
        <p className="text-sm text-muted-foreground">
          {t('alertRules.stepsCount', { count: rule.followUps.length })}
        </p>
      )}
    </>
  );
}

export function RuleRow({
  rule,
  monitors,
  groups,
  channels,
  onEdit,
  disabled,
}: {
  rule: AlertRoutingRule;
  monitors: SelectorOption[];
  groups: SelectorOption[];
  channels: NotificationChannel[];
  onEdit: (rule: AlertRoutingRule, trigger: HTMLButtonElement) => void;
  disabled: boolean;
}) {
  const scope = selectorSummary(rule.selector, monitors, groups);
  const names =
    rule.action.kind === 'deliver'
      ? rule.action.channelIds
          .map((id) => channels.find((channel) => channel.id === id)?.name ?? `#${id}`)
          .join(', ')
      : '';
  return (
    <li className="flex flex-col gap-2 px-4 py-3">
      <div className="flex flex-wrap items-center gap-2">
        <p className="font-medium">{t('alertRules.priorityValue', { priority: rule.priority })}</p>
        {!rule.enabled && <Badge variant="outline">{t('alertRules.disabled')}</Badge>}
      </div>
      <p className="text-sm text-muted-foreground">
        {rule.action.kind === 'discard'
          ? t('alertRules.discard')
          : `${t('alertRules.deliver')}: ${names}`}
      </p>
      <RuleDetails rule={rule} scope={scope} />
      <div className="flex flex-wrap gap-2">
        <Button
          disabled={disabled}
          variant="outline"
          size="sm"
          aria-label={t('alertRules.editNamed', { priority: rule.priority })}
          onClick={(event) => onEdit(rule, event.currentTarget)}
        >
          {t('alertRules.edit')}
        </Button>
        <DeleteRule rule={rule} disabled={disabled} />
      </div>
    </li>
  );
}

import { useRef, useState } from 'react';
import { LoaderCircle } from 'lucide-react';
import { alertRouting, type AlertRoutingRule, type AlertRuleComparison } from '@homora/contracts';
import { Button } from '@homora/ui/button';
import { formatDateTime, formatNumber, t } from '@/i18n/index';
import { api } from '@/lib/api-client';
import { parseRuleDraft, type RuleDraft } from './rule-draft';
import { withDraft } from './with-draft';

function Counts({ result }: { result: AlertRuleComparison }) {
  const rows = [
    ['changed', result.changed],
    ['movedChannel', result.movedChannel],
    ['newlySuppressed', result.newlySuppressed],
    ['noLongerSuppressed', result.noLongerSuppressed],
    ['groupingChanged', result.groupingChanged],
    ['silenced', result.silenced],
  ] as const;
  return (
    <dl className="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[1fr_auto]">
      {rows.map(([key, value]) => (
        <div key={key} className="contents">
          <dt>{t(`ruleComparison.${key}`)}</dt>
          <dd className="font-medium tabular-nums">{formatNumber(value)}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Replays recent local events through the saved rules and this draft; nothing is sent or saved. */
export function RuleComparison({
  draft,
  rule,
  rules,
}: {
  draft: RuleDraft;
  rule: AlertRoutingRule | null;
  rules: readonly AlertRoutingRule[];
}) {
  // What the comparison was run for: an edit to the draft or the rules drops it for good, so that
  // undoing the edit does not bring back a request or a result that was already abandoned.
  const inputKey = JSON.stringify([draft, rule?.id ?? null, rules]);
  const requests = useRef(0);
  const [run, setRun] = useState<{
    id: number;
    key: string;
    state: 'loading' | 'invalid' | 'error' | 'ready';
    result: AlertRuleComparison | null;
  } | null>(null);
  if (run && run.key !== inputKey) setRun(null);
  const active = run?.key === inputKey ? run : null;
  const state = active?.state ?? 'idle';
  const result = active?.result ?? null;
  async function compare() {
    const id = ++requests.current;
    const key = inputKey;
    const parsed = parseRuleDraft(draft);
    if (!parsed.success) {
      setRun({ id, key, state: 'invalid', result: null });
      return;
    }
    setRun({ id, key, state: 'loading', result: null });
    // Only the request still on screen may answer: not a dropped one, nor one replaced by another.
    const settle = (next: 'error' | 'ready', answer: AlertRuleComparison | null) =>
      setRun((current) =>
        current?.id === id ? { ...current, state: next, result: answer } : current,
      );
    try {
      settle(
        'ready',
        await api.request(alertRouting.compare, {
          body: { rules: withDraft(rules, rule, parsed.data) },
        }),
      );
    } catch {
      settle('error', null);
    }
  }
  return (
    <section
      aria-label={t('ruleComparison.title')}
      className="flex flex-col gap-3 rounded-md border p-3"
    >
      <h4 className="font-semibold">{t('ruleComparison.title')}</h4>
      <p className="text-sm text-muted-foreground">{t('ruleComparison.hint')}</p>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="w-fit"
        disabled={state === 'loading'}
        onClick={() => void compare()}
      >
        {state === 'loading' && <LoaderCircle className="animate-spin" data-icon="inline-start" />}
        {t('ruleComparison.run')}
      </Button>
      {state === 'invalid' && <p role="alert">{t('alertRules.invalid')}</p>}
      {state === 'error' && <p role="alert">{t('ruleComparison.error')}</p>}
      {state === 'ready' && result && (
        <div className="flex flex-col gap-3" role="status">
          <p className="text-sm">
            {result.sample.from !== null && result.sample.to !== null
              ? t('ruleComparison.sample', {
                  count: formatNumber(result.sample.size),
                  from: formatDateTime(result.sample.from),
                  to: formatDateTime(result.sample.to),
                })
              : t('ruleComparison.sampleNone')}
          </p>
          {!result.sample.sufficient && (
            <p className="font-medium">
              {t('ruleComparison.insufficient', { minimum: formatNumber(result.sample.minimum) })}
            </p>
          )}
          <Counts result={result} />
          {result.channels.length > 0 && (
            <ul className="flex flex-col gap-1 text-sm">
              {result.channels.map((channel) => (
                <li key={channel.id}>
                  {t('ruleComparison.channel', {
                    label: channel.label,
                    gained: formatNumber(channel.gained),
                    lost: formatNumber(channel.lost),
                  })}
                </li>
              ))}
            </ul>
          )}
          <p className="text-xs text-muted-foreground">{t('ruleComparison.untouched')}</p>
        </div>
      )}
    </section>
  );
}

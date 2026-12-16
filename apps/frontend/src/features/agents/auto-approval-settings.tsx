import { useState } from 'react';
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@homora/ui/field';
import { Switch } from '@homora/ui/switch';
import {
  AUTO_APPROVAL_CATEGORIES,
  AUTO_APPROVAL_HOURLY_LIMIT,
  type AutoApprovalCategory,
} from '@homora/shared';
import { agents } from '@homora/contracts';
import { t } from '@/i18n';
import { api, apiErrorText } from '@/lib/api-client';
import { setApiData, useApiQuery } from '@/lib/server-state';
import { canPropose } from './autonomy';
import { AlwaysAsks, AutonomyDial } from './autonomy-dial';

/** The agent's policy, loaded and saved through the server, which is the only source of truth. */
function useAutoApprovalPolicy(agentId: string) {
  const where = { params: { id: agentId } };
  const policy = useApiQuery(agents.autoApproval, where);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const categories: AutoApprovalCategory[] | null = policy.data?.categories ?? null;
  async function save(next: AutoApprovalCategory[]) {
    setSaving(true);
    setSaveError(null);
    try {
      const saved = await api.request(agents.setAutoApproval, {
        ...where,
        body: { categories: next },
      });
      setApiData(agents.autoApproval, where, () => saved);
    } catch (error) {
      setSaveError(apiErrorText(error, t('agents.autoApprovalSaveError')));
    }
    setSaving(false);
  }
  const error = policy.isError ? t('agents.autoApprovalLoadError') : saveError;
  return { categories, saving, error, save };
}

/**
 * Off by default. A person picks which reversible kinds of this agent's proposals apply without
 * review; each one leaves an inbox entry with Undo (ADR 0048).
 */
export function AutoApprovalSettings({ agentId, scopes }: { agentId: string; scopes: string[] }) {
  const { categories, saving, error, save } = useAutoApprovalPolicy(agentId);
  const busy = categories === null || saving;
  return (
    <section className="flex flex-col gap-3" aria-labelledby={`auto-approval-${agentId}`}>
      <h3 id={`auto-approval-${agentId}`} className="text-sm font-semibold">
        {t('agents.autoApproval')}
      </h3>
      <p className="text-sm text-muted-foreground">
        {t('agents.autoApprovalHint', { limit: AUTO_APPROVAL_HOURLY_LIMIT })}
      </p>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <AutonomyDial categories={categories} disabled={busy} onChoose={(next) => void save(next)} />
      <FieldGroup className="gap-0 divide-y rounded-lg border">
        {AUTO_APPROVAL_CATEGORIES.map((category) => {
          const on = categories?.includes(category) ?? false;
          return (
            <Field key={category} orientation="horizontal" className="p-3">
              <div className="flex flex-1 flex-col gap-1">
                <FieldLabel htmlFor={`auto-${agentId}-${category}`}>
                  {t(`agents.autoApproval.${category}`)}
                </FieldLabel>
                <FieldDescription>{t(`agents.autoApproval.${category}.hint`)}</FieldDescription>
                {categories !== null && (
                  <span className="font-mono text-xs text-muted-foreground">
                    {canPropose(category, scopes)
                      ? t(on ? 'agents.autonomy.runs' : 'agents.autonomy.asks')
                      : t('agents.autonomy.noScope')}
                  </span>
                )}
              </div>
              <Switch
                id={`auto-${agentId}-${category}`}
                checked={on}
                disabled={busy}
                onCheckedChange={(checked) =>
                  void save(
                    checked
                      ? [...(categories ?? []), category]
                      : (categories ?? []).filter((value) => value !== category),
                  )
                }
              />
            </Field>
          );
        })}
      </FieldGroup>
      <AlwaysAsks />
    </section>
  );
}

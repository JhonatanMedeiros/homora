import { useEffect, useState } from 'react';
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@homora/ui/field';
import { Switch } from '@homora/ui/switch';
import {
  AUTO_APPROVAL_CATEGORIES,
  AUTO_APPROVAL_HOURLY_LIMIT,
  type AutoApprovalCategory,
} from '@homora/shared';
import { t } from '@/i18n';
import { apiError } from '@/i18n/api-errors';
import { objectOf, readJson } from '@/lib/response';

const policyOf = objectOf<{ categories: AutoApprovalCategory[] }>({ categories: 'array' });

/** The agent's policy, loaded and saved through the server, which is the only source of truth. */
function useAutoApprovalPolicy(agentId: string) {
  const [categories, setCategories] = useState<AutoApprovalCategory[] | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let current = true;
    fetch(`/api/agents/${agentId}/auto-approval`)
      .then(async (response) => {
        if (!response.ok) throw new Error();
        const body = await readJson(response, policyOf);
        if (current) setCategories(body.categories);
        return null;
      })
      .catch(() => current && setError(t('agents.autoApprovalLoadError')));
    return () => {
      current = false;
    };
  }, [agentId]);
  async function toggle(category: AutoApprovalCategory, enabled: boolean) {
    if (!categories) return;
    const next = enabled
      ? [...categories, category]
      : categories.filter((value) => value !== category);
    setSaving(true);
    setError(null);
    const response = await fetch(`/api/agents/${agentId}/auto-approval`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ categories: next }),
    }).catch(() => null);
    const body: unknown = await response?.json().catch(() => null);
    if (response?.ok) {
      const saved = await readJson({ json: () => Promise.resolve(body) }, policyOf).catch(
        () => null,
      );
      if (saved) setCategories(saved.categories);
      else setError(t('agents.autoApprovalSaveError'));
    } else setError(apiError(body, t('agents.autoApprovalSaveError')));
    setSaving(false);
  }
  return { categories, saving, error, toggle };
}

/**
 * Off by default. A person picks which reversible kinds of this agent's proposals apply without
 * review; each one leaves an inbox entry with Undo (ADR 0048).
 */
export function AutoApprovalSettings({ agentId }: { agentId: string }) {
  const { categories, saving, error, toggle } = useAutoApprovalPolicy(agentId);
  return (
    <section className="flex flex-col gap-2" aria-labelledby={`auto-approval-${agentId}`}>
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
      <FieldGroup>
        {AUTO_APPROVAL_CATEGORIES.map((category) => (
          <Field key={category} orientation="horizontal">
            <div className="flex flex-1 flex-col gap-1">
              <FieldLabel htmlFor={`auto-${agentId}-${category}`}>
                {t(`agents.autoApproval.${category}`)}
              </FieldLabel>
              <FieldDescription>{t(`agents.autoApproval.${category}.hint`)}</FieldDescription>
            </div>
            <Switch
              id={`auto-${agentId}-${category}`}
              checked={categories?.includes(category) ?? false}
              disabled={categories === null || saving}
              onCheckedChange={(checked) => void toggle(category, checked)}
            />
          </Field>
        ))}
      </FieldGroup>
    </section>
  );
}

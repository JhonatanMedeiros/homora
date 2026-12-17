import type { AgentScope } from './agent-model';
import { isWriteScope } from './agent-model';
import { Spinner } from '@homora/ui/spinner';
import { Button } from '@homora/ui/button';
import { Field, FieldGroup, FieldLabel } from '@homora/ui/field';
import { Input } from '@homora/ui/input';
import { ResponsiveDialog } from '@/components/responsive-dialog';
import { t } from '@/i18n/index';
import { AgentScopeFields } from './agent-scope-fields';
import { useNewAgentForm } from './use-new-agent-form';

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Resolves true when the agent was created (the token dialog takes over). */
  onCreate: (name: string, scopes: AgentScope[]) => Promise<boolean>;
};

/** Step 1 of creating an agent: a name and what it can do. */
export function NewAgentDialog({ open, onOpenChange, onCreate }: Props) {
  const { name, setName, profile, custom, setCustom, saving, failed, scopes, choose, submit } =
    useNewAgentForm(onCreate);
  const writeCount = scopes.filter((scope) => isWriteScope(scope)).length;
  const readCount = scopes.length - writeCount;

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t('agents.newAgent')}
      description={t('agents.newAgentHint')}
      size="form"
    >
      <form onSubmit={(event) => void submit(event)} className="flex min-h-0 flex-1 flex-col gap-4">
        <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1 py-1">
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="agent-name">{t('agents.agentName')}</FieldLabel>
              <Input
                id="agent-name"
                required
                autoFocus
                maxLength={60}
                autoComplete="off"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder={t('agents.agentNamePlaceholder')}
              />
            </Field>
            <AgentScopeFields
              profile={profile}
              scopes={scopes}
              custom={custom}
              onChoose={choose}
              onCustomChange={setCustom}
            />
            <p className="text-sm text-muted-foreground">{t('agents.approvalNote')}</p>
            {failed && (
              <p role="alert" className="text-sm text-destructive">
                {t('agents.createFailed')}
              </p>
            )}
          </FieldGroup>
        </div>
        <div className="flex shrink-0 flex-col gap-2.5 border-t pt-3 sm:flex-row sm:items-center sm:justify-between sm:pt-4">
          <span className="font-mono text-xs text-muted-foreground tabular-nums">
            {t('agents.permissionsSummary', { read: readCount, write: writeCount })}
          </span>
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="ghost"
              className="w-full sm:w-auto"
              onClick={() => onOpenChange(false)}
            >
              {t('common.cancel')}
            </Button>
            <Button
              type="submit"
              className="w-full sm:w-auto"
              disabled={saving || !name.trim() || scopes.length === 0}
            >
              {saving && <Spinner data-icon="inline-start" />}
              {t('agents.createAgent')}
            </Button>
          </div>
        </div>
      </form>
    </ResponsiveDialog>
  );
}

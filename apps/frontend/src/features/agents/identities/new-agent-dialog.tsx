import type { AgentScope } from './agent-model';
import { Spinner } from '@homora/ui/spinner';
import { Button } from '@homora/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@homora/ui/dialog';
import { Field, FieldGroup, FieldLabel } from '@homora/ui/field';
import { Input } from '@homora/ui/input';
import { t } from '@/i18n/index';
import { AgentScopeFields } from './agent-scope-fields';
import { SHEET_CLASS } from '../sheet-class';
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

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={SHEET_CLASS}>
        <DialogHeader>
          <DialogTitle>{t('agents.newAgent')}</DialogTitle>
          <DialogDescription>{t('agents.newAgentHint')}</DialogDescription>
        </DialogHeader>
        <form onSubmit={(event) => void submit(event)}>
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
          <DialogFooter className="mt-4">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" disabled={saving || !name.trim() || scopes.length === 0}>
              {saving && <Spinner data-icon="inline-start" />}
              {t('agents.createAgent')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

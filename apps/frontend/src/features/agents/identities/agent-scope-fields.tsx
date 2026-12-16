import { Badge } from '@homora/ui/badge';
import { Checkbox } from '@homora/ui/checkbox';
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from '@homora/ui/field';
import { ToggleGroup, ToggleGroupItem } from '@homora/ui/toggle-group';
import { t, type MessageKey } from '@/i18n/index';
import {
  isWriteScope,
  scopeHint,
  scopeLabel,
  SCOPES,
  type AgentScope,
  type Profile,
} from './agent-model';

const PROFILE_OPTIONS: { id: Profile; label: MessageKey; hint: MessageKey }[] = [
  { id: 'read', label: 'profile.read', hint: 'profile.read.hint' },
  { id: 'suggest', label: 'profile.suggest', hint: 'profile.suggest.hint' },
  { id: 'custom', label: 'profile.custom', hint: 'profile.custom.hint' },
];

/** The profile an agent starts from and, for a custom one, each scope it may use. */
export function AgentScopeFields({
  profile,
  scopes,
  custom,
  onChoose,
  onCustomChange,
}: {
  profile: Profile;
  scopes: AgentScope[];
  custom: AgentScope[];
  onChoose: (profile: Profile) => void;
  onCustomChange: (update: (current: AgentScope[]) => AgentScope[]) => void;
}) {
  return (
    <>
      <FieldSet>
        <FieldLegend variant="label">{t('agents.profile')}</FieldLegend>
        <ToggleGroup
          type="single"
          variant="outline"
          spacing={2}
          value={profile}
          aria-label={t('agents.profile')}
          onValueChange={(value) => {
            const option = PROFILE_OPTIONS.find((item) => item.id === value);
            if (option) onChoose(option.id);
          }}
          className="grid w-full grid-cols-1 sm:grid-cols-3"
        >
          {PROFILE_OPTIONS.map((option) => (
            <ToggleGroupItem
              key={option.id}
              value={option.id}
              className="h-auto min-h-16 w-full max-w-none flex-col items-start gap-0.5 p-3 text-left text-sm whitespace-normal"
            >
              <span className="font-medium">{t(option.label)}</span>
              <span className="text-xs text-muted-foreground">{t(option.hint)}</span>
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </FieldSet>
      {profile === 'custom' ? (
        <FieldSet>
          <FieldLegend variant="label">{t('agents.canDo')}</FieldLegend>
          <FieldGroup className="gap-3">
            {SCOPES.map((scope) => (
              <Field key={scope.id} orientation="horizontal" className="items-start">
                <Checkbox
                  id={`scope-${scope.id}`}
                  checked={custom.includes(scope.id)}
                  onCheckedChange={(checked) =>
                    onCustomChange((current) =>
                      checked === true
                        ? [...new Set([...current, scope.id])]
                        : current.filter((item) => item !== scope.id),
                    )
                  }
                />
                <div className="flex flex-col gap-1">
                  <FieldLabel htmlFor={`scope-${scope.id}`}>{scopeLabel(scope.id)}</FieldLabel>
                  <FieldDescription>{scopeHint(scope)}</FieldDescription>
                </div>
              </Field>
            ))}
          </FieldGroup>
        </FieldSet>
      ) : (
        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium">{t('agents.canDo')}</span>
          <ul className="flex flex-wrap gap-1.5" aria-label={t('agents.canDo')}>
            {scopes.map((scope) => (
              <li key={scope}>
                <Badge variant={isWriteScope(scope) ? 'default' : 'secondary'}>
                  {scopeLabel(scope)}
                </Badge>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}

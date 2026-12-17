import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { Badge } from '@homora/ui/badge';
import { Checkbox } from '@homora/ui/checkbox';
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
  FieldLegend,
  FieldSet,
  FieldTitle,
} from '@homora/ui/field';
import { Input } from '@homora/ui/input';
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

type ScopeOption = (typeof SCOPES)[number];

function ScopeGroup({
  title,
  items,
  selected,
  onToggle,
}: {
  title: string;
  items: readonly ScopeOption[];
  selected: readonly AgentScope[];
  onToggle: (id: AgentScope, checked: boolean) => void;
}) {
  if (items.length === 0) return null;
  const activeCount = items.filter((item) => selected.includes(item.id)).length;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-xs font-medium text-muted-foreground">{title}</span>
        <span className="font-mono text-xs text-muted-foreground tabular-nums">
          {activeCount}/{items.length}
        </span>
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {items.map((scope) => {
          const checked = selected.includes(scope.id);
          return (
            <FieldLabel
              key={scope.id}
              htmlFor={`scope-${scope.id}`}
              className="cursor-pointer rounded-lg transition-colors hover:border-ring [&>*]:data-[slot=field]:p-3"
            >
              <Field orientation="horizontal" className="items-start">
                <Checkbox
                  id={`scope-${scope.id}`}
                  checked={checked}
                  aria-labelledby={`scope-title-${scope.id}`}
                  aria-describedby={`scope-desc-${scope.id}`}
                  className="mt-0.5 cursor-pointer"
                  onCheckedChange={(value) => onToggle(scope.id, value === true)}
                />
                <FieldContent className="min-w-0 gap-0.5">
                  <FieldTitle id={`scope-title-${scope.id}`} className="leading-snug">
                    {scopeLabel(scope.id)}
                  </FieldTitle>
                  <FieldDescription
                    id={`scope-desc-${scope.id}`}
                    className="text-xs leading-relaxed"
                  >
                    {scopeHint(scope)}
                  </FieldDescription>
                </FieldContent>
              </Field>
            </FieldLabel>
          );
        })}
      </div>
    </div>
  );
}

function CustomScopePicker({
  custom,
  onCustomChange,
}: {
  custom: AgentScope[];
  onCustomChange: (update: (current: AgentScope[]) => AgentScope[]) => void;
}) {
  const [query, setQuery] = useState('');
  const { readScopes, writeScopes } = useMemo(() => {
    const term = query.trim().toLowerCase();
    const matched = term
      ? SCOPES.filter(
          (scope) =>
            scope.id.toLowerCase().includes(term) ||
            scopeLabel(scope.id).toLowerCase().includes(term) ||
            scopeHint(scope).toLowerCase().includes(term),
        )
      : SCOPES;
    return {
      readScopes: matched.filter((scope) => !isWriteScope(scope.id)),
      writeScopes: matched.filter((scope) => isWriteScope(scope.id)),
    };
  }, [query]);

  const toggle = (id: AgentScope, checked: boolean) =>
    onCustomChange((current) =>
      checked ? [...new Set([...current, id])] : current.filter((item) => item !== id),
    );

  const empty = readScopes.length === 0 && writeScopes.length === 0;

  return (
    <FieldSet className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <FieldLegend variant="label" className="mb-0">
          {t('agents.canDo')}
        </FieldLegend>
        <span className="font-mono text-xs text-muted-foreground tabular-nums">
          {custom.length}/{SCOPES.length}
        </span>
      </div>
      <div className="relative">
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          type="search"
          value={query}
          aria-label={t('agents.scopeSearch')}
          placeholder={t('agents.scopeSearch')}
          onChange={(event) => setQuery(event.target.value)}
          className="pl-9"
        />
      </div>
      {empty ? (
        <p className="rounded-lg border border-dashed px-3 py-6 text-center text-sm text-muted-foreground">
          {t('agents.scopeSearchEmpty')}
        </p>
      ) : (
        <div className="flex flex-col gap-4">
          <ScopeGroup
            title={t('agents.access.read')}
            items={readScopes}
            selected={custom}
            onToggle={toggle}
          />
          <ScopeGroup
            title={t('agents.access.suggest')}
            items={writeScopes}
            selected={custom}
            onToggle={toggle}
          />
        </div>
      )}
    </FieldSet>
  );
}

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
          className="grid w-full grid-cols-1 items-stretch gap-2 sm:grid-cols-3"
        >
          {PROFILE_OPTIONS.map((option) => (
            <ToggleGroupItem
              key={option.id}
              value={option.id}
              className="h-full min-h-14 pointer-coarse:h-full w-full max-w-none flex-col items-start justify-start gap-0.5 px-3 py-2.5 text-left text-sm whitespace-normal data-[state=on]:border-primary sm:min-h-16 sm:py-3"
            >
              <span className="font-medium">{t(option.label)}</span>
              <span className="text-xs text-muted-foreground">{t(option.hint)}</span>
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </FieldSet>
      {profile === 'custom' ? (
        <CustomScopePicker custom={custom} onCustomChange={onCustomChange} />
      ) : (
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-medium">{t('agents.canDo')}</span>
            <span className="font-mono text-xs text-muted-foreground tabular-nums">
              {scopes.length}
            </span>
          </div>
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

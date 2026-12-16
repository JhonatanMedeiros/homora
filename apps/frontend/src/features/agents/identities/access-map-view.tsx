import { Check, ChevronDown, Minus } from 'lucide-react';
import { Badge } from '@homora/ui/badge';
import { Button } from '@homora/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@homora/ui/collapsible';
import { t } from '@/i18n/index';
import { scopeLabel } from './agent-model';
import { accessDomains, hasAccess, type AccessDomain, type ScopeAccess } from './access-map';

function ScopeChips({ title, scopes }: { title: string; scopes: ScopeAccess[] }) {
  if (scopes.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="w-16 shrink-0 text-xs text-muted-foreground">{title}</span>
      <ul className="flex min-w-0 flex-1 flex-wrap gap-1.5">
        {scopes.map(({ id, granted }) => (
          <li key={id} className="max-w-full">
            <Badge
              variant={granted ? 'secondary' : 'outline'}
              className={
                granted
                  ? 'whitespace-normal'
                  : 'border-dashed whitespace-normal text-muted-foreground'
              }
            >
              {granted ? <Check aria-hidden="true" /> : <Minus aria-hidden="true" />}
              <span className="sr-only">
                {t(granted ? 'agents.access.granted' : 'agents.access.notGranted')}:
              </span>
              {scopeLabel(id)}
            </Badge>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Domains({ domains }: { domains: AccessDomain[] }) {
  return (
    <ul className="flex flex-col divide-y rounded-lg border">
      {domains.map((entry) => (
        <li key={entry.domain} className="flex flex-col gap-1.5 p-3">
          <span className="font-mono text-xs font-medium">{entry.domain}</span>
          <ScopeChips title={t('agents.access.read')} scopes={entry.read} />
          <ScopeChips title={t('agents.access.suggest')} scopes={entry.suggest} />
        </li>
      ))}
    </ul>
  );
}

/** Every area an agent could reach, with what this one was granted. */
export function AccessMap({ scopes }: { scopes: string[] }) {
  const domains = accessDomains(scopes);
  const closed = domains.filter((entry) => !hasAccess(entry));
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-sm font-semibold">{t('agents.access')}</h3>
      <p className="text-sm text-muted-foreground">{t('agents.access.hint')}</p>
      <Domains domains={domains.filter((entry) => hasAccess(entry))} />
      {closed.length > 0 && (
        <Collapsible className="flex flex-col gap-2">
          <CollapsibleTrigger asChild>
            <Button type="button" variant="ghost" size="sm" className="group w-fit">
              {t('agents.access.other', { count: closed.length })}
              <ChevronDown
                data-icon="inline-end"
                className="transition-transform group-data-[state=open]:rotate-180"
              />
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <Domains domains={closed} />
          </CollapsibleContent>
        </Collapsible>
      )}
    </section>
  );
}

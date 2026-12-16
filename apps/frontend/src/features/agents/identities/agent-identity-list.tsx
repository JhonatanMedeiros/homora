import type { ReactNode } from 'react';
import { ChevronDown, Plus } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@homora/ui/collapsible';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from '@homora/ui/empty';
import { CardGridSkeleton } from '@/components/skeletons';
import { t } from '@/i18n/index';
import type { Agent } from './agent-model';

/** The agents that can act, the ones revoked, and the way to add another. */
export function AgentIdentityList({
  agentsLoaded,
  activeAgents,
  revokedAgents,
  renderCard,
  onCreate,
}: {
  agentsLoaded: boolean;
  activeAgents: Agent[];
  revokedAgents: Agent[];
  renderCard: (agent: Agent) => ReactNode;
  onCreate: () => void;
}) {
  return (
    <>
      <p className="text-sm text-muted-foreground">{t('agents.identitiesHint')}</p>
      <p className="text-sm text-muted-foreground">{t('agents.restHint')}</p>
      <pre className="overflow-x-auto rounded-md bg-muted p-3 font-mono text-xs">
        <code>{`curl -H 'Authorization: Bearer $TOKEN' ${window.location.origin}/api/v1/status`}</code>
      </pre>
      {agentsLoaded ? (
        activeAgents.length === 0 ? (
          <Empty className="border border-dashed py-8">
            <EmptyHeader>
              <EmptyTitle>
                {t(revokedAgents.length > 0 ? 'agents.noActive' : 'agents.noIdentities')}
              </EmptyTitle>
              <EmptyDescription>{t('agents.noIdentitiesHint')}</EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button type="button" onClick={() => onCreate()}>
                {t('agents.createFirst')}
              </Button>
            </EmptyContent>
          </Empty>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {activeAgents.map((agent) => renderCard(agent))}
            <li className="flex">
              <Button
                variant="ghost"
                type="button"
                onClick={() => onCreate()}
                className="h-auto p-0 whitespace-normal font-normal flex w-full min-w-0 flex-col items-center justify-center gap-1 rounded-xl border border-dashed p-4 text-center text-muted-foreground transition-colors hover:border-ring hover:text-foreground"
              >
                <span className="flex items-center gap-2 font-medium">
                  <Plus className="size-4" />
                  {t('agents.newAgent')}
                </span>
                <span className="text-sm">{t('agents.addCardHint')}</span>
              </Button>
            </li>
          </ul>
        )
      ) : (
        <CardGridSkeleton label={t('common.loading')} />
      )}
      {revokedAgents.length > 0 && (
        <Collapsible className="flex flex-col gap-3">
          <CollapsibleTrigger asChild>
            <Button type="button" variant="ghost" className="group w-fit">
              {t('agents.revokedList', { count: revokedAgents.length })}
              <ChevronDown
                data-icon="inline-end"
                className="transition-transform group-data-[state=open]:rotate-180"
              />
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {revokedAgents.map((agent) => renderCard(agent))}
            </ul>
          </CollapsibleContent>
        </Collapsible>
      )}
    </>
  );
}

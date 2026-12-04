import { TriangleAlert } from 'lucide-react';
import { Link } from 'react-router';
import { Button } from '@homora/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@homora/ui/tabs';
import { ServiceIcon } from '@/components/service-icon';
import { StatusMeta } from '@/components/status-meta';
import { StatusLight } from '@/components/status-light';
import { hostOf } from '@/lib/services';
import { ServiceLinksMenu } from '@/components/service-links-menu';
import { t } from '@/i18n';

import { useHostMapServicePanel, HostMapServicePanelProps } from './use-host-map-service-panel';

import { HostMapDependenciesTab } from './host-map-dependencies-tab';
export function HostMapServicePanel(props: HostMapServicePanelProps) {
  const panel = useHostMapServicePanel(props);
  const {
    service,
    runsOn,
    page,
    impact,
    suggestion,
    external,
    dependsOnList,
    usedByList,
    canEdit,
    onOpenCard,
    onChangeHost,
    onLinkSuggestion,
    onDismissSuggestion,
    onMarkExternal,
    hostEditor,
    extras,
    view,
    troubled,
    editingHost,
    setEditingHost,
    tab,
    setTab,
    inRouter,
    label,
  } = panel;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-3">
            <span
              aria-hidden="true"
              className="grid size-10 shrink-0 place-items-center rounded-lg bg-secondary text-lg font-semibold"
            >
              <ServiceIcon icon={service.icon} name={service.name} />
            </span>
            <h4 className="text-base font-semibold break-words">{service.name}</h4>
          </div>
          <StatusLight state={view.state} blocked={view.blocked} label={view.label} />
        </div>
        <a
          href={service.url}
          target={service.openTarget === 'same-tab' ? undefined : '_blank'}
          rel="noopener noreferrer"
          className="w-fit rounded-sm font-mono text-xs break-all text-muted-foreground underline underline-offset-2 outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {hostOf(service.url)}
          {service.openTarget !== 'same-tab' && (
            <span className="sr-only top-0 left-0">{t('card.opensNewTab')}</span>
          )}
        </a>
        <div className="-ml-2">
          <ServiceLinksMenu service={service} align="start" />
        </div>
      </div>
      <Tabs value={tab} onValueChange={setTab} className="gap-4">
        <TabsList aria-label={t('map.panel.tabs')} className="w-full pointer-coarse:h-12!">
          <TabsTrigger value="overview">{t('map.panel.overview')}</TabsTrigger>
          <TabsTrigger value="dependencies">
            {t('map.panel.dependencies')}
            <span className="font-mono text-xs tabular-nums">
              {dependsOnList.length + usedByList.length}
            </span>
          </TabsTrigger>
        </TabsList>
        <TabsContent value="overview" className="flex flex-col gap-4">
          {service.description && (
            <p className="text-sm text-muted-foreground">{service.description}</p>
          )}
          {troubled && !view.blocked && (
            <div
              role="alert"
              className="flex flex-col gap-1 rounded-lg border border-destructive/60 bg-destructive/10 p-3 text-sm"
            >
              <span className="flex items-center gap-1.5 font-semibold text-destructive">
                <TriangleAlert aria-hidden="true" className="size-4" />
                {t('map.panel.alert')}
              </span>
              {view.note && <p>{view.note}</p>}
              {impact && <p className="text-muted-foreground">{impact}</p>}
            </div>
          )}
          {(view.note || view.meta || view.tag) && !troubled && (
            <div className="flex flex-col gap-1 text-sm">
              <StatusMeta tag={view.tag} meta={view.meta} title={view.title} />
              {view.note && <p className="text-muted-foreground">{view.note}</p>}
            </div>
          )}
          {extras}
          {page && (
            <div className="flex flex-col gap-1">
              <span className={label}>{t('pages.title')}</span>
              <p className="text-sm break-words">{page}</p>
            </div>
          )}
          {suggestion && (
            <div className="flex flex-col gap-2 rounded-lg border border-primary/50 bg-accent/40 p-3 text-sm">
              <span className="font-semibold">
                {t(suggestion.strong ? 'map.suggest.strong' : 'map.suggest.medium')}:{' '}
                {suggestion.guest}
              </span>
              {suggestion.ambiguous && (
                <p className="text-muted-foreground">{t('hosts.suggest.ambiguous')}</p>
              )}
              {suggestion.evidence.length > 0 && (
                <ul
                  aria-label={t('map.suggest.evidence')}
                  className="text-xs text-muted-foreground"
                >
                  {suggestion.evidence.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              )}
              {canEdit && (
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    className="pointer-coarse:h-11"
                    onClick={onLinkSuggestion}
                  >
                    {t('map.suggest.link', { guest: suggestion.guest })}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="pointer-coarse:h-11"
                    onClick={onDismissSuggestion}
                  >
                    {t('map.suggest.dismiss')}
                  </Button>
                </div>
              )}
            </div>
          )}
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between gap-2">
              <span className={label}>{t('map.panel.runsOn')}</span>
              <Button
                type="button"
                variant="link"
                size="sm"
                className="h-auto p-0 text-xs pointer-coarse:min-h-11"
                onClick={() => (hostEditor ? setEditingHost((open) => !open) : onChangeHost())}
              >
                {editingHost ? t('dependencies.cancel') : t('map.panel.changeHost')}
              </Button>
            </div>
            <p className="text-sm break-words">{runsOn}</p>
            {editingHost && hostEditor}
          </div>
          {impact && (
            <div className="flex flex-col gap-1">
              <span className={label}>{t('map.panel.affectedBy')}</span>
              <p className="text-sm">{impact}</p>
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline" size="sm" className="pointer-coarse:h-11">
              <a
                href={service.url}
                target={service.openTarget === 'same-tab' ? undefined : '_blank'}
                rel="noopener noreferrer"
              >
                {t('map.panel.openService')}
              </a>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="pointer-coarse:h-11"
              onClick={onOpenCard}
            >
              {t('map.panel.openCard')}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="pointer-coarse:h-11"
              onClick={onChangeHost}
            >
              {t('common.edit')}
            </Button>
            {canEdit && !service.host && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="pointer-coarse:h-11"
                onClick={() => onMarkExternal(!external)}
              >
                {t(external ? 'map.external.unmark' : 'map.external.mark')}
              </Button>
            )}
          </div>
          {inRouter && (
            <Link
              to={`/services/${service.id}`}
              className="w-fit rounded-sm text-sm underline underline-offset-2 outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {t('map.panel.uptimeLink')}
            </Link>
          )}
        </TabsContent>
        <HostMapDependenciesTab panel={panel} />
      </Tabs>
    </div>
  );
}

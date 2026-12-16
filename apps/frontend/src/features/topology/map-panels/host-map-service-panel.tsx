import { TriangleAlert } from 'lucide-react';
import { Link } from 'react-router';
import { Button } from '@homora/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@homora/ui/tabs';
import { StatusMeta } from '@/components/status-meta';
import { t } from '@/i18n/index';
import { HostMapServiceHeading } from './host-map-service-heading';
import { HostMapSuggestionCard } from './host-map-suggestion-card';

import {
  handleServiceLaunch,
  useHostMapServicePanel,
  HostMapServicePanelProps,
} from './use-host-map-service-panel';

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
      <HostMapServiceHeading service={panel.service} view={view} />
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
            <HostMapSuggestionCard
              suggestion={suggestion}
              canEdit={canEdit}
              onLink={onLinkSuggestion}
              onDismiss={onDismissSuggestion}
            />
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
                onClick={(event) => handleServiceLaunch(event, service.id, service.url)}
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

import { Plus, X } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { TabsContent } from '@homora/ui/tabs';
import { t } from '@/i18n';
import { ImpactConsultation } from './impact-consultation';

import type { useHostMapServicePanel } from './use-host-map-service-panel';

/** What the service depends on, what uses it, and what an outage would reach. */
export function HostMapDependenciesTab({
  panel,
}: {
  panel: ReturnType<typeof useHostMapServicePanel>;
}) {
  const {
    service,
    chain,
    dependsOnList,
    usedByList,
    impactServices,
    canEdit,
    onSelect,
    onAddDependency,
    onRemoveDependency,
    label,
  } = panel;
  return (
    <>
      <TabsContent value="dependencies" className="flex flex-col gap-4">
        {chain.length > 1 && (
          <div className="flex flex-col gap-1">
            <span className={label}>{t('map.panel.reachedThrough')}</span>
            <ol className="flex flex-wrap items-center gap-x-1.5 text-sm">
              {chain.map((item, index) => (
                <li key={item.id} className="flex items-center gap-1.5">
                  {index > 0 && <span aria-hidden="true">→</span>}
                  <Button
                    type="button"
                    variant="link"
                    className="h-auto p-0 pointer-coarse:min-h-11"
                    aria-current={item.id === service.id ? 'true' : undefined}
                    onClick={() => onSelect(item.id)}
                  >
                    {item.name}
                  </Button>
                </li>
              ))}
            </ol>
          </div>
        )}
        {(dependsOnList.length > 0 || canEdit) && (
          <div className="flex flex-col gap-1">
            <span
              className={label}
            >{`${t('dependencies.title')} (${t('dependencies.manual')})`}</span>
            {dependsOnList.length > 0 && (
              <ul className="flex flex-col gap-0.5">
                {dependsOnList.map((item) => (
                  <li key={item.id} className="flex items-center justify-between gap-2">
                    <Button
                      type="button"
                      variant="link"
                      className="h-auto p-0 pointer-coarse:min-h-11"
                      onClick={() => onSelect(item.id)}
                    >
                      {item.name}
                    </Button>
                    {canEdit && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        className="size-7 pointer-coarse:size-11"
                        aria-label={t('dependencies.remove', { name: item.name })}
                        onClick={() => onRemoveDependency(item.id)}
                      >
                        <X />
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {canEdit && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-fit border-dashed"
                onClick={onAddDependency}
              >
                <Plus data-icon="inline-start" />
                {t('dependencies.add')}
              </Button>
            )}
          </div>
        )}
        {usedByList.length > 0 && (
          <div className="flex flex-col gap-1">
            <span className={label}>{t('dependencies.usedBy')}</span>
            <ul className="flex flex-wrap gap-x-3">
              {usedByList.map((item) => (
                <li key={item.id}>
                  <Button
                    type="button"
                    variant="link"
                    className="h-auto p-0 pointer-coarse:min-h-11"
                    onClick={() => onSelect(item.id)}
                  >
                    {item.name}
                  </Button>
                </li>
              ))}
            </ul>
          </div>
        )}
        <ImpactConsultation roots={[service]} services={impactServices} onSelect={onSelect} />
      </TabsContent>
    </>
  );
}

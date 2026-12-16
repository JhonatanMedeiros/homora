import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { Resolution } from '@homora/contracts';
import { Badge } from '@homora/ui/badge';
import { Button } from '@homora/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@homora/ui/collapsible';
import { ToggleGroup, ToggleGroupItem } from '@homora/ui/toggle-group';
import { t } from '@/i18n/index';
import { ResolutionItem } from './resolution-item';

type ServiceGroup = { key: string; name: string; items: Resolution[] };

function groupByService(resolutions: Resolution[]): ServiceGroup[] {
  const groups = new Map<string, ServiceGroup>();
  for (const item of resolutions) {
    const key = item.monitor.uid || item.monitor.name;
    let entry = groups.get(key);
    if (!entry) {
      entry = { key, name: item.monitor.name, items: [] };
      groups.set(key, entry);
    }
    entry.items.push(item);
  }
  return [...groups.values()];
}

export function ResolutionList({
  resolutions,
  grouped: controlledGrouped,
  allowGroupToggle = false,
}: {
  resolutions: Resolution[];
  grouped?: boolean;
  allowGroupToggle?: boolean;
}) {
  const [localGrouped, setLocalGrouped] = useState(false);
  const grouped = controlledGrouped ?? localGrouped;
  const toggle =
    allowGroupToggle && resolutions.length > 1 ? (
      <div className="flex justify-end">
        <ToggleGroup
          type="single"
          variant="outline"
          size="sm"
          value={grouped ? 'grouped' : 'list'}
          aria-label={t('knowledge.memory.viewLabel')}
          onValueChange={(value) => {
            if (value === 'grouped' || value === 'list') setLocalGrouped(value === 'grouped');
          }}
        >
          <ToggleGroupItem value="list" className="px-2.5 text-xs">
            {t('knowledge.memory.viewList')}
          </ToggleGroupItem>
          <ToggleGroupItem value="grouped" className="px-2.5 text-xs">
            {t('knowledge.memory.viewGrouped')}
          </ToggleGroupItem>
        </ToggleGroup>
      </div>
    ) : null;

  if (!grouped) {
    return (
      <div className="flex flex-col gap-3">
        {toggle}
        <ul aria-label={t('knowledge.memory.list')} className="flex flex-col gap-3">
          {resolutions.map((resolution) => (
            <ResolutionItem key={resolution.id} resolution={resolution} />
          ))}
        </ul>
      </div>
    );
  }

  const groups = groupByService(resolutions);
  return (
    <div className="flex flex-col gap-3">
      {toggle}
      <div
        aria-label={t('knowledge.memory.list')}
        data-homora="memory-grouped"
        className="flex flex-col gap-3"
      >
        {groups.map((group) => (
          <Collapsible key={group.key} defaultOpen asChild>
            <section className="rounded-xl border bg-muted/15 p-3">
              <CollapsibleTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="group mb-2 h-auto w-full justify-between px-1 py-1 text-left"
                >
                  <span className="flex items-center gap-2 font-medium">
                    <ChevronDown
                      aria-hidden="true"
                      className="size-4 text-muted-foreground transition-transform group-data-[state=closed]:-rotate-90"
                    />
                    <span>{group.name}</span>
                  </span>
                  <Badge variant="secondary" className="font-mono text-xs tabular-nums">
                    {group.items.length}
                  </Badge>
                </Button>
              </CollapsibleTrigger>
              <CollapsibleContent>
                <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
                  {group.items.map((resolution) => (
                    <ResolutionItem key={resolution.id} resolution={resolution} />
                  ))}
                </ul>
              </CollapsibleContent>
            </section>
          </Collapsible>
        ))}
      </div>
    </div>
  );
}

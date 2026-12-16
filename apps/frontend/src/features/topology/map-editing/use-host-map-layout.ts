import { useMemo } from 'react';
import type { Service } from '@homora/shared';
import { useHostMapArrangement } from './use-host-map-arrangement';
import type { MapGroupBy } from '../map-controls/index';
import type { buildHostView } from '../hosts';
import { arrangeLayout } from '../map-layout/index';
import { layoutForViewport, layoutGroups } from '../map-layout/index';

/** Where each container and tile goes: automatic for the window, then moved by the person. */
export function useHostMapLayout({
  groupBy,
  compare,
  services,
  model,
  collapsed,
}: {
  groupBy: MapGroupBy;
  compare: ((a: Service, b: Service) => number) | undefined;
  services: Service[];
  model: ReturnType<typeof buildHostView>;
  collapsed: Set<string>;
}) {
  const byGroup = groupBy === 'group';
  const arrangement = useHostMapArrangement(groupBy);
  // The collapsed set is rebuilt on each render, so the layout depends on its contents.
  const collapsedKey = [...collapsed].join('\n');
  const automatic = useMemo(() => {
    if (byGroup) {
      const ordered = compare ? [...services].sort(compare) : services;
      return layoutGroups(ordered, [...new Set(services.map((service) => service.category))]);
    }
    // The window minus the map's header, toolbar and zoom bar.
    return layoutForViewport(
      model,
      { collapsed: new Set(collapsedKey.split('\n')) },
      window.innerWidth - 48,
      window.innerHeight - 200,
    );
  }, [byGroup, compare, services, model, collapsedKey]);
  const layout = useMemo(
    () => arrangeLayout(automatic, arrangement.positions),
    [automatic, arrangement.positions],
  );

  return { layout, arrangement };
}

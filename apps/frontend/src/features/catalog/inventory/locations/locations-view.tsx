import { useRef, useState } from 'react';
import type { InventoryLocation } from '@homora/contracts';
import { EmptyNote } from '@/components/empty-note';
import { TreeView } from '@/components/tree-view';
import { t } from '@/i18n/index';
import { AddLocation } from './location-actions';
import { LocationDetail } from './location-detail';
import { Loaded, Section } from '../section';
import { useLocations } from './use-locations';

function LocationTree({ locations }: { locations: readonly InventoryLocation[] }) {
  const [chosen, setChosen] = useState<string | null>(null);
  const detail = useRef<HTMLDivElement>(null);
  const byId = new Map(locations.map((place) => [place.uid, place]));
  const selected = byId.get(chosen ?? '') ?? locations.find((place) => place.parentUid === null);
  return (
    <div className="grid items-start gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,18rem)]">
      <TreeView
        label={t('inventory.places.tree')}
        items={locations.map((place) => ({ id: place.uid, parentId: place.parentUid }))}
        selected={selected?.uid ?? null}
        onSelect={(uid) => {
          setChosen(uid);
          // On a phone the details are below the tree.
          detail.current?.scrollIntoView?.({ block: 'nearest' });
        }}
        renderItem={(uid) => {
          const place = byId.get(uid)!;
          return (
            <span className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-3">
              <span className="min-w-0 break-words">{place.name}</span>
              <span className="flex flex-wrap gap-x-2 font-mono text-xs text-muted-foreground">
                <span>{t('inventory.places.racks', { count: place.rackCount })}</span>
                <span>{t('inventory.places.items', { count: place.assetCount })}</span>
              </span>
            </span>
          );
        }}
      />
      <div ref={detail} className="scroll-mb-24 md:sticky md:top-4">
        {selected && <LocationDetail place={selected} all={locations} />}
      </div>
    </div>
  );
}

export function LocationsView() {
  const query = useLocations();
  return (
    <Loaded query={query}>
      {({ locations }) => (
        <Section title={t('inventory.view.locations')} actions={<AddLocation all={locations} />}>
          {locations.length === 0 ? (
            <EmptyNote>{t('inventory.places.empty')}</EmptyNote>
          ) : (
            <LocationTree locations={locations} />
          )}
        </Section>
      )}
    </Loaded>
  );
}

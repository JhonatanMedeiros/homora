/** The House tab of the network: the floor plan, with the signal estimated over it. */
import { inventoryHouseRoutes } from '@homora/contracts';
import { t } from '@/i18n';
import { useApiQuery } from '@/lib/server-state';
import { useLocations } from '../locations/index';
import { Loaded } from '../section';
import { HouseScreen } from './house-screen';

/** How often what is measured, and whether an access point answers, is read again. */
const CONTEXT_POLL_MS = 30_000;

export function HouseView() {
  const house = useApiQuery(inventoryHouseRoutes.get);
  const context = useApiQuery(inventoryHouseRoutes.context, undefined, {
    refetchInterval: CONTEXT_POLL_MS,
  });
  const locations = useLocations();
  const failure = t('house.loadError');
  return (
    <Loaded query={house} failure={failure}>
      {(plan) => (
        <Loaded query={context} failure={failure}>
          {(around) => (
            <Loaded query={locations} failure={failure}>
              {(places) => (
                <HouseScreen house={plan} context={around} locations={places.locations} />
              )}
            </Loaded>
          )}
        </Loaded>
      )}
    </Loaded>
  );
}

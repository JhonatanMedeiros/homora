import type { NavigateFunction } from 'react-router';
import { inventoryRackRoutes } from '@homora/contracts';
import { PageHeader } from '@/components/page-header';
import { useApiQuery } from '@/lib/server-state';
import { BackLink } from '../back-link';
import { racksPath } from '../paths';
import { EditRack, RemoveRack } from './rack-actions';
import { RackDesigner } from './rack-designer';
import { Loaded } from '../section';

export function RackScreen({ uid, navigate }: { uid: string; navigate: NavigateFunction }) {
  const query = useApiQuery(inventoryRackRoutes.get, { params: { uid } });
  return (
    <>
      <BackLink to={racksPath} />
      <Loaded query={query}>
        {(rack) => (
          <>
            <PageHeader
              title={rack.name}
              description={rack.location.join(' → ')}
              actions={
                <>
                  <EditRack rack={rack} />
                  <RemoveRack
                    rack={rack}
                    onRemoved={() => void navigate(racksPath, { replace: true })}
                  />
                </>
              }
            />
            <RackDesigner rack={rack} />
          </>
        )}
      </Loaded>
    </>
  );
}

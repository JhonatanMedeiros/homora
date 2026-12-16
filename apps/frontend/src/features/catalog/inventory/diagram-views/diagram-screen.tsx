import type { NavigateFunction } from 'react-router';
import { inventoryDiagramRoutes } from '@homora/contracts';
import { PageHeader } from '@/components/page-header';
import { useApiQuery } from '@/lib/server-state';
import { BackLink } from '../back-link';
import { RemoveDiagram } from '../diagram-editor/index';
import { DiagramEditor } from '../diagram-editor/index';
import { diagramsPath } from '../paths';
import { Loaded } from '../section';

export function DiagramScreen({ uid, navigate }: { uid: string; navigate: NavigateFunction }) {
  // Read again now and then, so status and names on the drawing stay current.
  const query = useApiQuery(
    inventoryDiagramRoutes.get,
    { params: { uid } },
    { refetchInterval: 30_000 },
  );
  return (
    <>
      <BackLink to={diagramsPath} />
      <Loaded query={query}>
        {(diagram) => (
          <>
            <PageHeader
              title={diagram.name}
              actions={
                <RemoveDiagram
                  diagram={diagram}
                  onRemoved={() => void navigate(diagramsPath, { replace: true })}
                />
              }
            />
            <DiagramEditor diagram={diagram} />
          </>
        )}
      </Loaded>
    </>
  );
}

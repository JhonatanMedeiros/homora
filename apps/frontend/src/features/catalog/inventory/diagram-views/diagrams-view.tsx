import { Link, useNavigate } from 'react-router';
import { inventoryDiagramRoutes } from '@homora/contracts';
import { EmptyNote } from '@/components/empty-note';
import { useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n/index';
import { AddDiagram } from '../diagram-editor/index';
import { diagramPath } from '../paths';
import { Loaded, Section } from '../section';
import { TOUCH_LINK } from '../link-class';

export function DiagramsView() {
  const query = useApiQuery(inventoryDiagramRoutes.list);
  const navigate = useNavigate();
  return (
    <Loaded query={query}>
      {({ diagrams }) => (
        <Section
          title={t('inventory.view.diagrams')}
          actions={<AddDiagram onAdded={(uid) => void navigate(diagramPath(uid))} />}
        >
          {diagrams.length === 0 ? <EmptyNote>{t('inventory.diagrams.empty')}</EmptyNote> : null}
          <ul className="flex flex-col divide-y">
            {diagrams.map((diagram) => (
              <li key={diagram.uid} className="flex flex-col py-2">
                <Link
                  className={`font-medium underline-offset-4 hover:underline ${TOUCH_LINK}`}
                  to={diagramPath(diagram.uid)}
                >
                  {diagram.name}
                </Link>
                <span className="text-sm text-muted-foreground">
                  {t('inventory.diagrams.nodeCount', { count: diagram.nodes })}
                </span>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </Loaded>
  );
}

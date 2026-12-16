import { Button } from '@homora/ui/button';
import { EmptyNote } from '@/components/empty-note';
import { t } from '@/i18n/index';
import type { Selection } from '../diagram-editor/index';
import type { Drawing } from '../diagram-editor/index';
import { nodeFacts, nodeTitle } from './diagram-text';

/** The drawing as two lists, for reading it without seeing it. */
export function DiagramOutline({
  drawing,
  selection,
  onSelect,
}: {
  drawing: Drawing;
  selection: Selection;
  onSelect: (selection: Selection) => void;
}) {
  const titles = new Map(drawing.nodes.map((node) => [node.id, nodeTitle(node)]));
  const entry = (type: 'node' | 'edge', id: string, text: string) => (
    <li key={id}>
      <Button
        type="button"
        variant={selection?.id === id ? 'secondary' : 'ghost'}
        size="sm"
        aria-pressed={selection?.id === id}
        className="h-auto max-w-full justify-start text-left whitespace-normal"
        onClick={() => onSelect({ type, id })}
      >
        {text}
      </Button>
    </li>
  );
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div>
        <h3 className="font-medium">{t('inventory.diagrams.items')}</h3>
        {drawing.nodes.length === 0 ? (
          <EmptyNote>{t('inventory.diagrams.noItems')}</EmptyNote>
        ) : null}
        <ul aria-label={t('inventory.diagrams.items')}>
          {drawing.nodes.map((node) =>
            entry('node', node.id, `${nodeTitle(node)} (${nodeFacts(node)})`),
          )}
        </ul>
      </div>
      <div>
        <h3 className="font-medium">{t('inventory.diagrams.lines')}</h3>
        {drawing.edges.length === 0 ? (
          <EmptyNote>{t('inventory.diagrams.noLines')}</EmptyNote>
        ) : null}
        <ul aria-label={t('inventory.diagrams.lines')}>
          {drawing.edges.map((edge) =>
            entry(
              'edge',
              edge.id,
              [`${titles.get(edge.from)} — ${titles.get(edge.to)}`, edge.label]
                .filter(Boolean)
                .join(': '),
            ),
          )}
        </ul>
      </div>
    </div>
  );
}

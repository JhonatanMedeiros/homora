import { Button } from '@homora/ui/button';
import { Link } from 'react-router';
import type { DiagramNode } from '@homora/contracts';
import { FormSelect, FormSelectOption } from '@/components/form-select';
import { t } from '@/i18n/index';
import {
  addEdge,
  removeNode,
  resizeNode,
  type Change,
  type Drawing,
} from '../diagram-editor/index';
import { nodeTitle } from './diagram-text';
import { assetPath } from '../paths';
import { TOUCH_LINK } from '../link-class';

export function NodeControls({
  drawing,
  node,
  onChange,
}: {
  drawing: Drawing;
  node: DiagramNode;
  onChange: (change: Change) => void;
}) {
  const others = drawing.nodes.filter((held) => held.id !== node.id);
  const action = (label: string, change: Change) => (
    <Button type="button" variant="outline" size="sm" onClick={() => onChange(change)}>
      {label}
    </Button>
  );
  return (
    <>
      <FormSelect
        aria-label={t('inventory.diagrams.connectTo')}
        value=""
        onChange={({ target }) => {
          if (target.value) onChange(addEdge(node.id, target.value));
        }}
      >
        <FormSelectOption value="">{t('inventory.diagrams.connectTo')}</FormSelectOption>
        {others.map((other) => (
          <FormSelectOption key={other.id} value={other.id}>
            {nodeTitle(other)}
          </FormSelectOption>
        ))}
      </FormSelect>
      <div className="flex flex-wrap gap-2">
        {action(t('inventory.diagrams.larger'), resizeNode(node.id, 1.25))}
        {action(t('inventory.diagrams.smaller'), resizeNode(node.id, 0.8))}
        {action(t('inventory.diagrams.removeNode'), removeNode(node.id))}
      </div>
      {node.assetUid ? (
        <Link
          className={`text-sm underline underline-offset-4 ${TOUCH_LINK}`}
          to={assetPath(node.assetUid)}
        >
          {t('inventory.diagrams.openRecord')}
        </Link>
      ) : null}
    </>
  );
}

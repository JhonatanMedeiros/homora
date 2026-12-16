import { Button } from '@homora/ui/button';
import { Field, FieldLabel } from '@homora/ui/field';
import { Input } from '@homora/ui/input';
import { Textarea } from '@homora/ui/textarea';
import { useId } from 'react';
import type { DiagramNode } from '@homora/contracts';
import { t } from '@/i18n/index';
import type { Selection } from './diagram-canvas';
import { removeEdge, relabelEdge, relabelNode, type Change, type Drawing } from './diagram-model';
import { NodeControls } from './diagram-node-controls';
import { nodeTitle } from '../diagram-views/index';

type Props = {
  drawing: Drawing;
  selection: Selection;
  onChange: (change: Change) => void;
};

function NodeLabel({ node, onChange }: { node: DiagramNode; onChange: Props['onChange'] }) {
  const id = useId();
  if (node.kind !== 'text' && node.kind !== 'group') return null;
  const Control = node.kind === 'text' ? Textarea : Input;
  return (
    <Field>
      <FieldLabel htmlFor={id}>{t(`inventory.diagrams.label.${node.kind}`)}</FieldLabel>
      <Control
        id={id}
        maxLength={1000}
        value={node.label}
        onChange={(event) => onChange(relabelNode(node.id, event.target.value))}
      />
    </Field>
  );
}

/** What can be done with the selected node or line. */
export function DiagramInspector({ drawing, selection, onChange }: Props) {
  const id = useId();
  const node = drawing.nodes.find((held) => held.id === selection?.id);
  const edge = drawing.edges.find((held) => held.id === selection?.id);
  if (node)
    return (
      <div className="flex flex-col gap-3">
        <h3 className="font-medium break-words">{nodeTitle(node)}</h3>
        <NodeLabel node={node} onChange={onChange} />
        <NodeControls drawing={drawing} node={node} onChange={onChange} />
      </div>
    );
  if (edge)
    return (
      <div className="flex flex-col gap-3">
        <Field>
          <FieldLabel htmlFor={id}>{t('inventory.diagrams.label.line')}</FieldLabel>
          <Input
            id={id}
            maxLength={120}
            value={edge.label}
            onChange={(event) => onChange(relabelEdge(edge.id, event.target.value))}
          />
        </Field>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="self-start"
          onClick={() => onChange(removeEdge(edge.id))}
        >
          {t('inventory.diagrams.removeLine')}
        </Button>
      </div>
    );
  return <p className="text-sm text-muted-foreground">{t('inventory.diagrams.selectHint')}</p>;
}

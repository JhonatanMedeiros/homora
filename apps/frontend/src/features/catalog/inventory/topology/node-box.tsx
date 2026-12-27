/** One node of the drawing: what it is, how it hangs, and how it is, in words. */
import { use } from 'react';
import { TriangleAlert } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { cn } from '@homora/ui/lib/utils';
import { nodeFacts } from './node-facts';
import { t } from '@/i18n';
import { rateText, shortRate } from './link-rate';
import { MapContext } from './map-actions';
import { NodeIcon } from './node-icon';
import { NodeMenu } from './node-menu';
import type { NodeItem } from './tree';

const DOTS = {
  online: 'bg-success',
  offline: 'bg-destructive',
  stale: 'ring-[1.5px] ring-muted-foreground ring-inset',
  unknown: 'ring-[1.5px] ring-muted-foreground ring-inset',
};

/** A box of the tree is a button laid out as a card: two lines, as tall as its place. */
export const BOX =
  'h-auto min-h-11 min-w-0 justify-start gap-2 rounded-lg border bg-card px-2 py-1 text-left font-normal hover:border-primary';

export function NodeButton({
  item,
  internetState,
  selected,
  onSelect,
  className,
  style,
}: {
  item: NodeItem;
  /** What the references answer, for the internet node: it has no record to take a state from. */
  internetState?: string;
  selected: boolean;
  onSelect: (id: string) => void;
  className?: string;
  style?: React.CSSProperties;
}) {
  const { node, link } = item;
  const rate = use(MapContext).nodeRates.get(node.id);
  const facts = node.kind === 'internet' ? [internetState ?? ''] : nodeFacts(item);
  // The box cuts what does not fit; its name says all of it, and so does this.
  const title = [node.name, ...facts, rate ? rateText(rate) : ''].filter(Boolean).join(' · ');
  return (
    <NodeMenu item={item}>
      <Button
        type="button"
        variant="outline"
        data-node={node.id}
        aria-pressed={selected}
        title={title}
        onClick={() => onSelect(node.id)}
        className={cn(BOX, selected && 'border-primary bg-primary/10', className)}
        style={style}
      >
        <NodeIcon node={node} />
        <span className="flex min-w-0 flex-1 flex-col leading-tight">
          <span className="truncate font-medium">{node.name}</span>
          {facts.map((line) => (
            <span key={line} data-fact className="truncate text-xs text-muted-foreground">
              {line}
            </span>
          ))}
          {rate ? (
            <span className="truncate text-xs tabular-nums">
              <span aria-hidden="true">{shortRate(rate)}</span>
              <span className="sr-only">{rateText(rate)}</span>
            </span>
          ) : null}
        </span>
        {link?.origin === 'manual-link' ? (
          <span className="sr-only">{t('topo.addedByYou')}</span>
        ) : null}
        {node.conflicts.length > 0 ? (
          <TriangleAlert aria-label={t('topo.review')} className="size-3.5 shrink-0" />
        ) : null}
        {node.status ? (
          <>
            <span
              aria-hidden="true"
              className={cn('size-2 shrink-0 rounded-full', DOTS[node.status])}
            />
            <span className="sr-only">{t(`topo.status.${node.status}`)}</span>
          </>
        ) : null}
      </Button>
    </NodeMenu>
  );
}

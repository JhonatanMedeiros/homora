import { use } from 'react';
import { Minus, Plus } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { cn } from '@homora/ui/lib/utils';
import { t } from '@/i18n';
import { MapContext } from './map-actions';
import type { NodeItem } from './tree';

/** Opens and closes what hangs from a node; the menu only repeats it. */
export function BranchToggle({
  item: { node, below, folded },
  className,
  style,
}: {
  item: NodeItem;
  className?: string;
  style?: React.CSSProperties;
}) {
  const { toggleBranch } = use(MapContext);
  if (!toggleBranch || below === 0) return null;
  const Icon = folded ? Plus : Minus;
  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      aria-expanded={!folded}
      aria-label={t(folded ? 'topo.expand' : 'topo.collapse', { name: node.name })}
      onClick={() => toggleBranch(node.id)}
      className={cn('size-6 rounded-full bg-card pointer-coarse:size-11', className)}
      style={style}
    >
      <Icon aria-hidden="true" className="size-3.5" />
    </Button>
  );
}

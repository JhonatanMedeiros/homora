import { Button } from '@homora/ui/button';
import { cn } from '@homora/ui/lib/utils';
import { t } from '@/i18n';
import { BOX } from './node-box';
import type { GroupItem } from './tree';

/** What a group holds, so that folding never hides that something is wrong. */
function groupFacts({ members, expanded, omitted }: GroupItem) {
  if (expanded)
    return omitted > 0 ? t('topo.group.omitted', { count: omitted }) : t('topo.group.fold');
  const online = members.filter((node) => node.status === 'online').length;
  const offline = members.filter((node) => node.status === 'offline').length;
  return [
    online > 0 ? t('topo.group.online', { count: online }) : '',
    offline > 0 ? t('topo.group.offline', { count: offline }) : '',
    t('topo.group.show'),
  ]
    .filter(Boolean)
    .join(' · ');
}

export function GroupButton({
  item,
  onToggle,
  className,
  style,
}: {
  item: GroupItem;
  onToggle: (id: string) => void;
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <Button
      type="button"
      variant="outline"
      aria-expanded={item.expanded}
      onClick={() => onToggle(item.id)}
      className={cn(BOX, 'border-dashed', className)}
      style={style}
    >
      <span className="flex min-w-0 flex-1 flex-col leading-tight">
        <span className="truncate font-medium">
          {t('topo.group', { count: item.members.length })}
        </span>
        <span className="truncate text-xs text-muted-foreground">{groupFacts(item)}</span>
      </span>
    </Button>
  );
}

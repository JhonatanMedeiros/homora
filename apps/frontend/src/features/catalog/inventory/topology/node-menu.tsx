/** Shortcuts for a node of the drawing. Everything here is also on the screen or on its page. */
import { use, type ReactNode } from 'react';
import { Link } from 'react-router';
import { ChevronsDownUp, ChevronsUpDown, ExternalLink, Link2, Pencil } from 'lucide-react';
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from '@homora/ui/context-menu';
import { t } from '@/i18n';
import { MapContext } from './map-actions';
import { nodePath } from './topology-text';
import type { NodeItem } from './tree';

export function NodeMenu({
  item: { node, below, folded },
  children,
}: {
  item: NodeItem;
  /** The node; it opens the menu on right click, long press or the context menu key. */
  children: ReactNode;
}) {
  const { view, toggleBranch, addLink, edit } = use(MapContext);
  const recorded = (node.kind === 'device' || node.kind === 'equipment') && node.uid !== null;
  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>{children}</ContextMenuTrigger>
      {/* A context menu opens to one side of the finger and does not slide sideways, so on a
          phone it takes at most half the width. */}
      <ContextMenuContent
        aria-label={node.name}
        className="max-md:max-w-[calc(50vw-0.75rem)] max-md:min-w-0"
      >
        <ContextMenuItem asChild>
          <Link to={nodePath(node)}>
            <ExternalLink aria-hidden="true" />
            {t('netdev.menu.open')}
          </Link>
        </ContextMenuItem>
        {toggleBranch && below > 0 ? (
          <ContextMenuItem onSelect={() => toggleBranch(node.id)}>
            {folded ? <ChevronsUpDown aria-hidden="true" /> : <ChevronsDownUp aria-hidden="true" />}
            {t(folded ? 'topo.menu.expand' : 'topo.menu.collapse')}
          </ContextMenuItem>
        ) : null}
        {view === 'physical' && recorded ? (
          <ContextMenuItem onSelect={() => addLink(node.uid!, node.id)}>
            <Link2 aria-hidden="true" />
            {t('topo.menu.addLink')}
          </ContextMenuItem>
        ) : null}
        {node.kind === 'device' && node.uid !== null ? (
          <ContextMenuItem onSelect={() => edit(node.uid!, node.id)}>
            <Pencil aria-hidden="true" />
            {t('netdev.edit')}
          </ContextMenuItem>
        ) : null}
      </ContextMenuContent>
    </ContextMenu>
  );
}

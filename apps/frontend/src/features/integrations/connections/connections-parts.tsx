import { Plus, RotateCw } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@homora/ui/alert-dialog';
import { Button } from '@homora/ui/button';
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@homora/ui/empty';
import { TabsList, TabsTrigger } from '@homora/ui/tabs';
import { CardGridSkeleton } from '@/components/skeletons';
import { t } from '@/i18n/index';
import { isPlaygroundMode } from '@/lib/runtime-mode';
import { ConnectionCard } from './connection-card';
import type { Connection } from './connection-model';
import type { useConnectionsPage } from '../use-connections-page';

type Widget = NonNullable<ReturnType<typeof useConnectionsPage>['removingWidget']>;

/** The two tabs with how many each holds, and the button that adds a connection. */
export function ConnectionsTabBar({
  tab,
  connections,
  widgets,
  onAdd,
}: {
  tab: string;
  connections: number | null;
  widgets: number;
  onAdd: () => void;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 border-b">
      <TabsList variant="line" className="rounded-none p-0">
        <TabsTrigger value="connections" className="min-h-10 flex-none rounded-none px-3">
          {t('connections.tab')}
          {connections !== null && (
            <span className="font-mono text-xs text-muted-foreground tabular-nums">
              {connections}
            </span>
          )}
        </TabsTrigger>
        <TabsTrigger value="widgets" className="min-h-10 flex-none rounded-none px-3">
          {t('widgets.tab')}
          <span className="font-mono text-xs text-muted-foreground tabular-nums">{widgets}</span>
        </TabsTrigger>
      </TabsList>
      {!isPlaygroundMode() && tab === 'connections' && connections !== null && (
        <Button type="button" size="sm" className="mb-1.5" onClick={onAdd}>
          <Plus data-icon="inline-start" />
          {t('connections.add')}
        </Button>
      )}
    </div>
  );
}

/** The connections as cards, or the loading, retry and empty states that stand in for them. */
export function ConnectionsList({
  items,
  loadFailed,
  onRetry,
  onOpen,
}: {
  items: Connection[] | null;
  loadFailed: boolean;
  onRetry: () => void;
  onOpen: (item: Connection) => void;
}) {
  return items === null && loadFailed ? (
    <Button type="button" variant="outline" className="w-fit" onClick={onRetry}>
      <RotateCw data-icon="inline-start" />
      {t('connections.retryLoad')}
    </Button>
  ) : items === null ? (
    <CardGridSkeleton label={t('connections.loading')} />
  ) : items.length === 0 ? (
    <Empty className="border border-dashed">
      <EmptyHeader>
        <EmptyTitle className="font-label text-lg">{t('connections.empty')}</EmptyTitle>
        <EmptyDescription>{t('connections.emptyHint')}</EmptyDescription>
      </EmptyHeader>
    </Empty>
  ) : (
    <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
      {items.map((item) => (
        <li key={item.id} className="flex min-w-0">
          <ConnectionCard item={item} onOpen={onOpen} />
        </li>
      ))}
    </ul>
  );
}

/** Asks before removing a widget. */
export function RemoveWidgetDialog({
  widget,
  onClose,
  onRemove,
}: {
  widget: Widget | null;
  onClose: () => void;
  onRemove: (widget: Widget) => void;
}) {
  return (
    <AlertDialog open={widget !== null} onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {t('widgets.removeTitle', { name: widget?.name ?? '' })}
          </AlertDialogTitle>
          <AlertDialogDescription>{t('widgets.removeBody')}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={() => {
              const target = widget;
              onClose();
              if (target) onRemove(target);
            }}
          >
            {t('common.remove')}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

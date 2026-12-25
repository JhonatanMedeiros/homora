import { Plus } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { PageHeader } from '@/components/page-header';
import { HeartbeatList } from '@/features/monitoring/heartbeats/index';
import { useHeartbeatQuery } from '@/features/monitoring/heartbeats/index';
import { HeartbeatDialogs } from '@/features/monitoring/heartbeats/index';
import { useHeartbeatsController } from '@/features/monitoring/heartbeats/index';
import { focusLinkedRow, useLinkedItem } from '@/hooks/use-linked-item';
import { t } from '@/i18n';

export function HeartbeatsPage() {
  const query = useHeartbeatQuery();
  const controller = useHeartbeatsController();
  useLinkedItem(Boolean(query.data), (id) => focusLinkedRow(`[data-heartbeat="${id}"]`));
  const add = (
    <Button
      ref={controller.focus.addButton}
      onClick={() => {
        controller.focus.remember();
        controller.setEditing({ draft: null });
      }}
    >
      <Plus data-icon="inline-start" />
      {t('heartbeat.add')}
    </Button>
  );
  return (
    <section aria-label={t('heartbeat.title')} className="flex flex-col gap-6">
      <PageHeader
        title={t('heartbeat.title')}
        description={t('heartbeat.description')}
        actions={query.data?.length ? add : undefined}
      />
      <HeartbeatList query={query} add={add} controller={controller} />
      <HeartbeatDialogs controller={controller} />
    </section>
  );
}

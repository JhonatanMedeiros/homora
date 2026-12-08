import { Plus } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { PageHeader } from '@/components/page-header';
import { HeartbeatList } from '@/features/monitoring/heartbeats/heartbeat-list';
import { useHeartbeatQuery } from '@/features/monitoring/heartbeats/use-heartbeat-query';
import { HeartbeatDialogs } from '@/features/monitoring/heartbeats/heartbeat-dialogs';
import { useHeartbeatsController } from '@/features/monitoring/heartbeats/use-heartbeats-controller';
import { t } from '@/i18n';

export function HeartbeatsPage() {
  const query = useHeartbeatQuery();
  const controller = useHeartbeatsController();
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

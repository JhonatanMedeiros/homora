import { useState } from 'react';
import { Plus } from 'lucide-react';
import { Alert, AlertDescription } from '@homora/ui/alert';
import { Button } from '@homora/ui/button';
import { TabsList, TabsTrigger } from '@homora/ui/tabs';
import { PageHeader } from '@/components/page-header';
import { isPlaygroundMode } from '@/lib/runtime-mode';
import { t } from '@/i18n';
import { AgentsSummary } from './agents-summary';
import { TtlDialog } from './connecting/index';

/** The page title, with the buttons that connect an agent or add one. */
export function AgentsHeader({
  onConnect,
  onCreate,
}: {
  onConnect: () => void;
  onCreate: () => void;
}) {
  const playground = isPlaygroundMode();
  return (
    <PageHeader
      title={t('agents.title')}
      description={t('agents.description')}
      actions={
        playground ? undefined : (
          <>
            <Button type="button" variant="outline" onClick={() => onConnect()}>
              {t('agents.connect')}
            </Button>
            <Button type="button" onClick={() => onCreate()}>
              <Plus />
              {t('agents.newAgent')}
            </Button>
          </>
        )
      }
    />
  );
}

/** The counts at the top, and the dialog that changes how long a proposal waits. */
export function AgentsOverview({
  pending,
  active,
  approved,
  ttl,
  onTtlChange,
  onSaveTtl,
}: {
  pending: number | null;
  active: number | null;
  approved: number | null;
  ttl: Parameters<typeof TtlDialog>[0]['ttl'];
  onTtlChange: Parameters<typeof TtlDialog>[0]['onTtlChange'];
  onSaveTtl: Parameters<typeof TtlDialog>[0]['onSave'];
}) {
  const [editingTtl, setEditingTtl] = useState(false);
  return (
    <>
      <AgentsSummary
        pending={pending}
        active={active}
        approved={approved}
        ttl={ttl}
        onChangeTtl={() => setEditingTtl(true)}
      />
      <TtlDialog
        open={editingTtl}
        onOpenChange={setEditingTtl}
        ttl={ttl}
        onTtlChange={onTtlChange}
        onSave={onSaveTtl}
      />
    </>
  );
}

/** The last message from an action, and the notice when the page could not load. */
export function AgentsNotices({
  message,
  loadFailed,
}: {
  message: string | null;
  loadFailed: boolean;
}) {
  return (
    <>
      <div role="status" className="empty:hidden">
        {message && (
          <Alert>
            <AlertDescription className="text-foreground">{message}</AlertDescription>
          </Alert>
        )}
      </div>
      {loadFailed && (
        <Alert variant="destructive">
          <AlertDescription>{t('agents.loadFailed')}</AlertDescription>
        </Alert>
      )}
    </>
  );
}

/** The two views of the page, with how many proposals wait and how many agents are active. */
export function AgentsTabList({ pending, active }: { pending: number; active: number }) {
  const playground = isPlaygroundMode();
  return (
    <TabsList variant="line" className="w-full justify-start rounded-none border-b p-0">
      <TabsTrigger value="proposals" className="min-h-10 flex-none rounded-none px-3">
        {t('agents.proposals')}
        {pending > 0 && <span className="font-mono text-xs tabular-nums">{pending}</span>}
      </TabsTrigger>
      {!playground && (
        <TabsTrigger value="agents" className="min-h-10 flex-none rounded-none px-3">
          {t('agents.identities')}
          {active > 0 && <span className="font-mono text-xs tabular-nums">{active}</span>}
        </TabsTrigger>
      )}
    </TabsList>
  );
}

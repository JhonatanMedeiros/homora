import { useState } from 'react';
import { capacity, discovery, integrations, type ResponseOf } from '@homora/contracts';
import { hasInventoryDomain } from '@homora/integrations';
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
import { api } from '@/lib/api-client';
import { invalidate, useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n/index';
import { CapacityCreateForm } from './capacity-create';
import { ImportedCapacity, type SourceOption } from './capacity-import';
import { CapacityMetricCard } from './capacity-metric-card';

type Series = ResponseOf<typeof capacity.list>['series'][number];
function useCapacitySettings() {
  const list = useApiQuery(capacity.list, undefined, { refetchInterval: 60_000 });
  const drafts = useApiQuery(capacity.imports);
  const agents = useApiQuery(discovery.sources);
  const connections = useApiQuery(integrations.connections);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [retiring, setRetiring] = useState<Series | null>(null);
  const options: SourceOption[] = [
    ...(agents.data?.sources ?? [])
      .filter((item) => item.revoked === 0)
      .map((item) => ({ value: `agent|${item.id}`, name: item.name, kind: 'agent' as const })),
    ...(connections.data ?? [])
      .filter((item) => hasInventoryDomain(item.type, 'hosts'))
      .map((item) => ({
        value: `integration-host|${item.id}`,
        name: item.name,
        kind: 'integration-host' as const,
        type: item.type,
      })),
  ];
  async function retire() {
    if (!retiring) return;
    setBusy(true);
    setError(false);
    try {
      await api.request(capacity.retire, { params: { id: retiring.id } });
      await invalidate(capacity.list);
      setRetiring(null);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  return { list, drafts, error, setError, busy, retiring, setRetiring, options, retire };
}
type State = ReturnType<typeof useCapacitySettings>;
function ImportedDrafts({ state }: { state: State }) {
  if (!state.drafts.data || state.drafts.data.drafts.length === 0) return null;
  return (
    <div className="flex flex-col gap-3">
      <h3 className="font-medium">{t('capacitySettings.imports')}</h3>
      <p className="text-sm text-muted-foreground">{t('capacitySettings.importHint')}</p>
      {state.drafts.data.drafts.map((draft) => (
        <ImportedCapacity
          key={draft.id}
          draft={draft}
          options={state.options}
          onError={() => state.setError(true)}
        />
      ))}
    </div>
  );
}
function MetricList({ state }: { state: State }) {
  return (
    <>
      {state.list.isPending && <p role="status">{t('capacity.loading')}</p>}
      {state.list.isError && <p role="alert">{t('capacity.error')}</p>}
      {state.list.data && (
        <div className="flex flex-col gap-3">
          <h3 className="font-medium">{t('capacitySettings.metricList')}</h3>
          {state.list.data.series.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t('capacity.empty')}</p>
          ) : (
            state.list.data.series.map((item) => (
              <CapacityMetricCard
                key={item.id}
                item={item}
                onError={() => state.setError(true)}
                onRetire={state.setRetiring}
              />
            ))
          )}
        </div>
      )}
    </>
  );
}
function RetireDialog({ state }: { state: State }) {
  return (
    <AlertDialog
      open={state.retiring !== null}
      onOpenChange={(open) => {
        if (!open) state.setRetiring(null);
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('capacitySettings.retireTitle')}</AlertDialogTitle>
          <AlertDialogDescription>{t('capacitySettings.retireHint')}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t('capacitySettings.cancel')}</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={state.busy}
            onClick={() => void state.retire()}
          >
            {t('capacitySettings.retire')}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
export function CapacitySettings() {
  const state = useCapacitySettings();
  return (
    <section aria-labelledby="capacity-settings-title" className="flex min-w-0 flex-col gap-4">
      <div>
        <h2 id="capacity-settings-title" className="text-xl">
          {t('capacitySettings.title')}
        </h2>
        <p className="text-sm text-muted-foreground">{t('capacitySettings.hint')}</p>
      </div>
      {state.error && (
        <p role="alert" className="text-sm text-destructive">
          {t('capacitySettings.saveError')}
        </p>
      )}
      <ImportedDrafts state={state} />
      <MetricList state={state} />
      <CapacityCreateForm
        options={state.options}
        onError={() => state.setError(true)}
        clearError={() => state.setError(false)}
      />
      <RetireDialog state={state} />
    </section>
  );
}

import { PageHeader } from '@/components/page-header';
import { Discovery } from '@/features/catalog/discovery/discovery';
import { Connections } from '@/features/integrations/connections/index';
import { isPlaygroundMode } from '@/lib/runtime-mode';
import { t } from '@/i18n';
import { useLocation } from 'react-router';
import { connectionDraft } from '@/features/integrations/connections/index';

export function IntegrationsPage({ onImported }: { onImported: () => void | Promise<void> }) {
  const location = useLocation();
  const state: unknown = location.state;
  const draft =
    state && typeof state === 'object' && 'connectionDraft' in state
      ? connectionDraft(state.connectionDraft)
      : null;
  return (
    <section aria-label={t('integrations.title')} className="flex flex-col gap-6">
      <PageHeader title={t('integrations.title')} description={t('integrations.description')} />
      <Connections initialDraft={draft} />
      {!isPlaygroundMode() && <Discovery onImported={onImported} />}
    </section>
  );
}

import { PageHeader } from '@/components/page-header';
import { Discovery } from '@/features/catalog/discovery/index';
import { Connections } from '@/features/integrations/connections-page';
import { isPlaygroundMode } from '@/lib/runtime-mode';
import { t } from '@/i18n';
import { useLocation, useNavigate } from 'react-router';
import { integrations } from '@homora/contracts';
import { invalidate } from '@/lib/server-state';
import { invalidateInventory } from '@/features/catalog/inventory/index';
import { connectionDraft, connectionStart } from '@/features/integrations/connections/index';

export function IntegrationsPage({ onImported }: { onImported: () => void | Promise<void> }) {
  const location = useLocation();
  const state: unknown = location.state;
  const navigate = useNavigate();
  const given = state && typeof state === 'object' ? state : {};
  const draft =
    'connectionDraft' in given
      ? connectionDraft(given.connectionDraft)
      : 'connect' in given
        ? connectionStart(given.connect)
        : null;
  // The guide of the Network page sent the person here for one connection, and goes on from there.
  const fromGuide = 'from' in given && given.from === 'network-guide';
  const backToGuide = async () => {
    await Promise.all([invalidateInventory(), invalidate(integrations.connections)]);
    await navigate('/network');
  };
  return (
    <section aria-label={t('integrations.title')} className="flex flex-col gap-6">
      <PageHeader title={t('integrations.title')} description={t('integrations.description')} />
      <Connections initialDraft={draft} onConnected={fromGuide ? backToGuide : undefined} />
      {!isPlaygroundMode() && <Discovery onImported={onImported} />}
    </section>
  );
}

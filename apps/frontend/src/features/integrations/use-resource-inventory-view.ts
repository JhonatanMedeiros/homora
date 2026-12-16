import { toast } from 'sonner';
import { useMemo, useState } from 'react';
import type { IntegrationResource } from '@homora/integrations';
import { filterResources } from '@homora/integrations/resources/client';
import { t } from '@/i18n';
import type { Connection } from './connections/index';
import { deleteLink } from './resource-api';
import { useResourceInventory } from './use-resource-inventory';

/** The inventory of a connection with what the person is doing to it: filtering, choosing, linking. */
export function useResourceInventoryView(connection: Connection) {
  const { inventory, links, cards, groups, refreshing, refresh, reloadSide } = useResourceInventory(
    connection.id,
  );
  const [query, setQuery] = useState('');
  const [type, setType] = useState('all');
  const [state, setState] = useState('all');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [linking, setLinking] = useState<IntegrationResource | null>(null);
  const [creating, setCreating] = useState<IntegrationResource[] | null>(null);
  const [error, setError] = useState('');
  const resources = useMemo(
    () => (inventory.status === 'ready' ? inventory.resources : []),
    [inventory],
  );
  const visible = useMemo(
    () => filterResources(resources, query, type, state),
    [resources, query, type, state],
  );
  const chosen = visible.filter((resource) => selected.has(resource.uuid));

  async function unlink(resource: IntegrationResource) {
    const link = links.find(
      (item) => item.integrationId === connection.id && item.resourceUuid === resource.uuid,
    );
    if (!link) return;
    setError('');
    try {
      await deleteLink(link.serviceId);
      await reloadSide();
      toast.success(t('resources.changeSaved'));
    } catch (failure) {
      const message = failure instanceof Error ? failure.message : t('resources.actionFailed');
      setError(message);
      toast.error(message);
    }
  }

  return {
    inventory,
    links,
    cards,
    groups,
    refreshing,
    refresh,
    reloadSide,
    query,
    setQuery,
    type,
    setType,
    state,
    setState,
    selected,
    setSelected,
    linking,
    setLinking,
    creating,
    setCreating,
    error,
    resources,
    visible,
    chosen,
    unlink,
  };
}

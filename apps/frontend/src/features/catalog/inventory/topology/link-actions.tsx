/** Ending, erasing and removing: each asks first and says what stays. */
import { dependencies, networkTopologyRoutes, type TopologyNode } from '@homora/contracts';
import { api } from '@/lib/api-client';
import { invalidate } from '@/lib/server-state';
import { t } from '@/i18n';
import { ConfirmDialog } from '../confirm-dialog';
import { useInventoryAction } from '../use-inventory';
import { useFocusHeadingWhenGone } from './use-focus-heading';

type Props = {
  trigger: string;
  name: string;
  hint: string;
  done: string;
  run: () => Promise<unknown>;
};

function Confirmed({ trigger, name, hint, done, run }: Props) {
  const removing = useFocusHeadingWhenGone();
  const action = useInventoryAction(() => removing(run), { success: done });
  return (
    <ConfirmDialog
      trigger={trigger}
      triggerLabel={name}
      title={trigger}
      description={`${name}. ${hint}`}
      confirm={trigger}
      action={{ ...action, mutate: (close) => action.mutate(null, { onSuccess: close }) }}
    />
  );
}

const endLink = (id: number) =>
  api.request(networkTopologyRoutes.endLink, { params: { id: String(id) } });

export function EndLink({ linkId, link }: { linkId: number; link: string }) {
  return (
    <Confirmed
      trigger={t('topo.end')}
      name={t('topo.endNamed', { link })}
      hint={t('topo.endHint')}
      done={t('topo.endedDone')}
      run={() => endLink(linkId)}
    />
  );
}

export function Unidentify({ linkId, name }: { linkId: number; name: string }) {
  return (
    <Confirmed
      trigger={t('topo.unidentify')}
      name={t('topo.unidentifyNamed', { name })}
      hint={t('topo.endHint')}
      done={t('topo.endedDone')}
      run={() => endLink(linkId)}
    />
  );
}

export function EraseLink({ linkId, from, to }: { linkId: number; from: string; to: string }) {
  return (
    <Confirmed
      trigger={t('topo.erase')}
      name={t('topo.eraseNamed', { from, to })}
      hint={t('topo.eraseHint')}
      done={t('topo.erased')}
      run={() => api.request(networkTopologyRoutes.removeLink, { params: { id: String(linkId) } })}
    />
  );
}

export function RemoveDependency({ from, to }: { from: TopologyNode; to: TopologyNode }) {
  return (
    <Confirmed
      trigger={t('topo.dependRemove')}
      name={t('topo.dependRemoveNamed', { from: from.name, to: to.name })}
      hint={t('topo.dependRemoveHint')}
      done={t('topo.dependRemoved')}
      run={async () => {
        await api.request(dependencies.remove, {
          params: { id: String(from.serviceId), other: String(to.serviceId) },
        });
        await invalidate(dependencies.list);
      }}
    />
  );
}

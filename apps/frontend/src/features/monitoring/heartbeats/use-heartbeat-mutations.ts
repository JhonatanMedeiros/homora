import { useState } from 'react';
import { toast } from 'sonner';
import { heartbeatRoutes, type Heartbeat, type HeartbeatInput } from '@homora/contracts';
import { t } from '@/i18n';
import { api, explained } from '@/lib/api-client';
import { invalidate } from '@/lib/server-state';

type ConfirmAction = 'rotate' | 'resolve' | 'remove';
type Confirmation = { kind: ConfirmAction; heartbeat: Heartbeat };
type Secret = { id: number; token: string };
export const refreshHeartbeats = () =>
  invalidate(heartbeatRoutes.list, heartbeatRoutes.history, heartbeatRoutes.links);

async function saveConfig(id: number | null, input: HeartbeatInput): Promise<Secret | null> {
  if (id === null) {
    const created = await explained(
      api.request(heartbeatRoutes.create, { body: input }),
      t('heartbeat.saveFailed'),
    );
    return { id: created.heartbeat.id, token: created.token };
  }
  await explained(
    api.request(heartbeatRoutes.update, { params: { id }, body: input }),
    t('heartbeat.saveFailed'),
  );
  return null;
}

async function confirmAction(confirm: Confirmation): Promise<Secret | null> {
  const id = confirm.heartbeat.id;
  if (confirm.kind === 'rotate') {
    const result = await api.request(heartbeatRoutes.rotate, { params: { id } });
    return { id, token: result.token };
  }
  if (confirm.kind === 'resolve') await api.request(heartbeatRoutes.resolve, { params: { id } });
  else await api.request(heartbeatRoutes.remove, { params: { id } });
  return null;
}

export function useHeartbeatMutations() {
  const [confirm, setConfirm] = useState<Confirmation | null>(null);
  const [secret, setSecret] = useState<Secret | null>(null);
  const [busy, setBusy] = useState(false);
  async function save(id: number | null, input: HeartbeatInput) {
    const nextSecret = await saveConfig(id, input);
    if (nextSecret) setSecret(nextSecret);
    await refreshHeartbeats();
    toast.success(t('heartbeat.saved'));
  }
  async function guarded(work: () => Promise<void>) {
    setBusy(true);
    try {
      await work();
      await refreshHeartbeats();
    } catch {
      toast.error(t('heartbeat.actionFailed'));
    } finally {
      setBusy(false);
    }
  }
  const toggle = (heartbeat: Heartbeat) =>
    guarded(async () => {
      await api.request(heartbeatRoutes.enable, {
        params: { id: heartbeat.id },
        body: { enabled: !heartbeat.enabled },
      });
    });
  const perform = () =>
    confirm &&
    guarded(async () => {
      const nextSecret = await confirmAction(confirm);
      if (nextSecret) setSecret(nextSecret);
      setConfirm(null);
    });
  return { confirm, setConfirm, secret, setSecret, busy, save, toggle, perform };
}

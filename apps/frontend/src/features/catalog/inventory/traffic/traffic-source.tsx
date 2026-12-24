/** One source: whether it is recorded, how the last reading went, and what was measured. */
import { useId, useState } from 'react';
import { networkTrafficRoutes, type TrafficSource } from '@homora/contracts';
import { TRAFFIC_LIMITS } from '@homora/shared';
import { CheckboxLabel } from '@/components/checkbox-label';
import { api, explained } from '@/lib/api-client';
import { useApiMutation } from '@/lib/server-state';
import { formatDateTime, t } from '@/i18n';
import { ConfirmDialog } from '../confirm-dialog';
import { Section } from '../section';
import { TrafficHistoryPanel } from './traffic-history';

function useSourceChange(source: TrafficSource) {
  return useApiMutation(
    (body: { recording: boolean; erase: boolean }) =>
      explained(
        api.request(networkTrafficRoutes.set, {
          params: { id: String(source.connectionId) },
          body,
        }),
        t('nettraffic.saveError'),
      ),
    { invalidates: [networkTrafficRoutes.sources, networkTrafficRoutes.history] },
  );
}

function Recording({ source }: { source: TrafficSource }) {
  const change = useSourceChange(source);
  const [erase, setErase] = useState(false);
  const id = useId();
  const on = source.recording;
  const named = t(on ? 'nettraffic.stopNamed' : 'nettraffic.startNamed', { name: source.name });
  return (
    <ConfirmDialog
      trigger={t(on ? 'nettraffic.stop' : 'nettraffic.start')}
      triggerLabel={named}
      confirmLabel={named}
      title={t(on ? 'nettraffic.stopTitle' : 'nettraffic.startTitle', { name: source.name })}
      description={t(on ? 'nettraffic.stopHint' : 'nettraffic.startHint')}
      confirm={t(on ? 'nettraffic.stop' : 'nettraffic.start')}
      action={{
        mutate: (done) =>
          change.mutate({ recording: !on, erase: on && erase }, { onSuccess: done }),
        isPending: change.isPending,
        error: change.error,
        reset: () => {
          setErase(false);
          change.reset();
        },
      }}
    >
      {on ? (
        <CheckboxLabel id={id} checked={erase} onChange={setErase}>
          {t('nettraffic.alsoErase')}
        </CheckboxLabel>
      ) : null}
    </ConfirmDialog>
  );
}

function Erase({ source }: { source: TrafficSource }) {
  const change = useSourceChange(source);
  return (
    <ConfirmDialog
      destructive
      trigger={t('nettraffic.erase')}
      triggerLabel={t('nettraffic.eraseNamed', { name: source.name })}
      confirmLabel={t('nettraffic.eraseNamed', { name: source.name })}
      title={t('nettraffic.eraseTitle', { name: source.name })}
      description={t('nettraffic.eraseHint')}
      confirm={t('nettraffic.erase')}
      action={{
        mutate: (done) =>
          change.mutate({ recording: source.recording, erase: true }, { onSuccess: done }),
        isPending: change.isPending,
        error: change.error,
        reset: change.reset,
      }}
    />
  );
}

/** How old the last attempt is, and why it read nothing. */
function Status({ source, readAt }: { source: TrafficSource; readAt: number }) {
  const { attemptedAt, failure } = source;
  if (attemptedAt === null)
    return (
      <p role="status" className="text-sm text-muted-foreground">
        {t('nettraffic.waiting')}
      </p>
    );
  const time = formatDateTime(attemptedAt);
  if (failure)
    return (
      <p role="alert" className="text-sm break-words">
        {t('netdev.collection.failed', {
          reason: t(`netdev.collection.failure.${failure}`),
          time,
        })}
      </p>
    );
  const old = readAt - attemptedAt > TRAFFIC_LIMITS.maxGapSeconds * 1000;
  return (
    <p className="text-xs text-muted-foreground">
      {t(old ? 'netdev.collection.old' : 'netdev.collection.read', { time })}
    </p>
  );
}

/** `readAt` is when the list was read: what an attempt is old compared with. */
export function TrafficSourceCard({ source, readAt }: { source: TrafficSource; readAt: number }) {
  const recorded = source.devices.length > 0;
  return (
    <Section
      title={source.name}
      actions={
        <>
          {source.collects || source.recording ? <Recording source={source} /> : null}
          {recorded ? <Erase source={source} /> : null}
        </>
      }
    >
      {source.collects ? null : <p className="text-sm">{t('nettraffic.unsupported')}</p>}
      {source.recording ? (
        <Status source={source} readAt={readAt} />
      ) : (
        <p className="text-sm text-muted-foreground">
          {t(recorded ? 'nettraffic.stopped' : 'nettraffic.off')}
        </p>
      )}
      {recorded ? <TrafficHistoryPanel source={source} /> : null}
    </Section>
  );
}

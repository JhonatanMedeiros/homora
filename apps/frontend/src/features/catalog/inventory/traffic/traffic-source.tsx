/** Whether each source is recorded, how its last reading went, and the actions on both. */
import { useId, useState } from 'react';
import { networkTrafficRoutes, type TrafficSource } from '@homora/contracts';
import { TRAFFIC_LIMITS } from '@homora/shared';
import { CheckboxLabel } from '@/components/checkbox-label';
import { api, explained } from '@/lib/api-client';
import { useApiMutation } from '@/lib/server-state';
import { formatDateTime, t } from '@/i18n';
import { ConfirmDialog } from '../confirm-dialog';
import { Section } from '../section';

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

/**
 * How old the last attempt is, and why it read nothing. `readAt` is when the list was read: what an
 * attempt is old compared with. `problemsOnly` is for beside the figures, where a reading that went
 * well needs no line of its own.
 */
export function SourceStatus({
  source,
  readAt,
  problemsOnly = false,
}: {
  source: TrafficSource;
  readAt: number;
  problemsOnly?: boolean;
}) {
  const { attemptedAt, failure, recording } = source;
  if (!recording) return null;
  if (attemptedAt === null)
    return (
      <p role="status" className="text-sm text-muted-foreground">
        {t('nettraffic.waiting')}
      </p>
    );
  const time = formatDateTime(attemptedAt);
  if (failure === 'turned-off')
    return (
      <p role="status" className="text-sm break-words">
        {t('netdev.collection.failure.turned-off')}
      </p>
    );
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
  if (problemsOnly && !old) return null;
  return (
    <p className="text-xs text-muted-foreground">
      {t(old ? 'netdev.collection.old' : 'netdev.collection.read', { time })}
    </p>
  );
}

function Row({ source, readAt }: { source: TrafficSource; readAt: number }) {
  const recorded = source.devices.length > 0;
  return (
    <li className="flex min-w-0 flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0">
      <div className="min-w-0">
        <h3 className="font-medium break-words">{source.name}</h3>
        {source.collects ? null : <p className="text-sm">{t('nettraffic.unsupported')}</p>}
        {source.recording ? (
          <>
            <p className="text-sm text-muted-foreground">{t('nettraffic.on')}</p>
            {/* With a history on screen, what went wrong is said beside its figures. */}
            {recorded && (source.failure || source.attemptedAt === null) ? null : (
              <SourceStatus source={source} readAt={readAt} />
            )}
          </>
        ) : (
          <p className="text-sm text-muted-foreground">
            {t(recorded ? 'nettraffic.stopped' : 'nettraffic.off')}
          </p>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        {source.collects || source.recording ? <Recording source={source} /> : null}
        {recorded ? <Erase source={source} /> : null}
      </div>
    </li>
  );
}

export function TrafficRecording({
  sources,
  readAt,
}: {
  sources: readonly TrafficSource[];
  readAt: number;
}) {
  if (sources.length === 0) return null;
  return (
    <Section title={t('nettraffic.recordingTitle')}>
      <ul className="m-0 flex list-none flex-col divide-y p-0">
        {sources.map((source) => (
          <Row key={source.connectionId} source={source} readAt={readAt} />
        ))}
      </ul>
    </Section>
  );
}

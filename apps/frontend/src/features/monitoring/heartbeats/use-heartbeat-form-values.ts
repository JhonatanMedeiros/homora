import { useState } from 'react';
import { heartbeatInputSchema, type Heartbeat, type HeartbeatInput } from '@homora/contracts';
import { fromLocalInput, toLocalInput } from '@/features/monitoring/maintenance/index';
import { dates } from '@/i18n/index';

type ScheduleKind = HeartbeatInput['schedule']['kind'];
export function useHeartbeatFormValues(draft: Heartbeat | null, preset?: HeartbeatInput) {
  const initial = draft ?? preset ?? null;
  const original = initial?.schedule;
  const [name, setName] = useState(initial?.name ?? '');
  const [serviceId, setServiceId] = useState(() => serviceIdOf(draft));
  const [kind, setKind] = useState<ScheduleKind>(original?.kind ?? 'interval');
  const [interval, setInterval] = useState(
    original?.kind === 'interval' ? String(original.intervalMs / 60_000) : '60',
  );
  const [anchor, setAnchor] = useState(() =>
    toLocalInput(original?.kind === 'interval' ? original.anchor : Date.now()),
  );
  const [times, setTimes] = useState(
    original?.kind === 'times' ? original.times.join(', ') : '09:00',
  );
  const [cron, setCron] = useState(original?.kind === 'cron' ? original.expression : '0 9 * * *');
  const [timezone, setTimezone] = useState(() =>
    initial && 'schedule' in initial && 'timezone' in initial.schedule
      ? initial.schedule.timezone
      : initialTimezone(draft),
  );
  const [tolerance, setTolerance] = useState(String((initial?.toleranceMs ?? 300_000) / 60_000));
  const [runtime, setRuntime] = useState(
    initial?.maxRuntimeMs ? String(initial.maxRuntimeMs / 60_000) : '',
  );
  const [isPublic, setPublic] = useState(initial?.isPublic ?? false);
  const key = JSON.stringify([kind, interval, anchor, times, cron, timezone, tolerance]);
  // An untouched field keeps its instant: the input has no seconds and cannot tell repeated hours apart.
  const keptAnchor =
    original?.kind === 'interval' && anchor === toLocalInput(original.anchor)
      ? original.anchor
      : null;
  return {
    keptAnchor,
    name,
    setName,
    serviceId,
    setServiceId,
    kind,
    setKind,
    interval,
    setInterval,
    anchor,
    setAnchor,
    times,
    setTimes,
    cron,
    setCron,
    timezone,
    setTimezone,
    tolerance,
    setTolerance,
    runtime,
    setRuntime,
    isPublic,
    setPublic,
    key,
  };
}

export type HeartbeatFormValues = ReturnType<typeof useHeartbeatFormValues>;
export function parseHeartbeatForm(values: HeartbeatFormValues): HeartbeatInput | null {
  const { kind, interval, anchor, times, cron, timezone, name, isPublic, tolerance, runtime } =
    values;
  const schedule =
    kind === 'interval'
      ? {
          kind,
          intervalMs: Number(interval) * 60_000,
          anchor: values.keptAnchor ?? fromLocalInput(anchor),
        }
      : kind === 'times'
        ? { kind, times: times.split(',').map((value) => value.trim()), timezone }
        : { kind, expression: cron.trim(), timezone };
  const result = heartbeatInputSchema.safeParse({
    name,
    schedule,
    isPublic,
    serviceId: values.serviceId ? Number(values.serviceId) : null,
    toleranceMs: Number(tolerance) * 60_000,
    maxRuntimeMs: runtime.trim() ? Number(runtime) * 60_000 : null,
  });
  return result.success ? result.data : null;
}

function serviceIdOf(draft: Heartbeat | null) {
  return draft?.serviceId ? String(draft.serviceId) : '';
}

function initialTimezone(draft: Heartbeat | null) {
  const schedule = draft?.schedule;
  return schedule && schedule.kind !== 'interval' ? schedule.timezone : dates().zone();
}

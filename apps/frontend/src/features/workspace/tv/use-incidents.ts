import { useEffect, useEffectEvent, useRef, useState } from 'react';
import type { Alert } from './data/index';
import type { TvProfile } from './profiles/index';
import { observe, RECOVERY_MS, type Tracker } from './scheduling/index';
import { useIncidentSound } from './use-incident-sound';
import type { TvPresentation } from './use-tv-view';

/** How long the interruption of each mode holds the screen. */
export const TAKEOVER_MS = { timed: 30_000, adaptive: 10_000 };

type State = {
  reset: string;
  tracker: Tracker | null;
  /** When the current interruption ends; null while there is none. */
  until: number | null;
  /** Alerts someone sent back to the rotation; here only, nothing is acknowledged. */
  dismissed: ReadonlySet<string>;
};

const fresh = (reset: string): State => ({
  reset,
  tracker: null,
  until: null,
  dismissed: new Set(),
});

/**
 * What the presentation says about incidents now. It only reads what monitoring says: nothing is
 * checked, acknowledged or changed from here.
 */
export function useIncidents(
  profile: TvProfile,
  presentation: TvPresentation | null,
  /** Quiet hours: everything is shown, nothing sounds. */
  quiet = false,
) {
  const settings = profile.incidents;
  // What may be shown decides what is remembered: another profile or privacy starts over.
  const reset = `${profile.id}:${JSON.stringify(profile.privacy)}`;
  const [state, setState] = useState<State>(() => fresh(reset));
  const sound = useIncidentSound(settings);
  const view = presentation && !presentation.stale ? presentation.view : null;
  const readAt = presentation?.now ?? 0;
  const tracked = useRef<{ reset: string; tracker: Tracker | null }>({ reset, tracker: null });

  const announce = useEffectEvent((started: number, recovered: number) => {
    if (quiet) return;
    if (started > 0) sound.announce('alert');
    else if (recovered > 0 && settings.sound.recovery) sound.announce('recovery');
  });

  useEffect(() => {
    if (!view) return;
    const previous = tracked.current.reset === reset ? tracked.current.tracker : null;
    const { tracker, started, recovered } = observe(previous, view, settings, readAt);
    tracked.current = { reset, tracker };
    announce(started.length, recovered.length);
    const length =
      settings.mode === 'timed' || settings.mode === 'adaptive' ? TAKEOVER_MS[settings.mode] : null;
    setState((now) => {
      const base = now.reset === reset ? now : fresh(reset);
      const until = length !== null && started.length > 0 ? Date.now() + length : base.until;
      return { ...base, tracker, until };
    });
  }, [view, settings, reset, readAt]);

  useEffect(() => {
    if (state.until === null) return;
    const timer = window.setTimeout(
      () => setState((now) => ({ ...now, until: null })),
      Math.max(0, state.until - Date.now()),
    );
    return () => window.clearTimeout(timer);
  }, [state.until]);

  const current = state.reset === reset ? state.tracker : null;
  const off = settings.mode === 'off';
  const active: Alert[] = off ? [] : (current?.active ?? []);
  const waiting = active.filter((alert) => !state.dismissed.has(alert.key));
  const takeover =
    waiting.length > 0 &&
    (settings.mode === 'persistent' ||
      ((settings.mode === 'timed' || settings.mode === 'adaptive') && state.until !== null));
  const recoveries = off
    ? []
    : (current?.recoveries ?? []).filter((item) => readAt - item.at < RECOVERY_MS);

  return {
    active,
    recoveries,
    takeover,
    /** A timed interruption leaves nothing behind. */
    indicator: settings.mode !== 'timed' && !takeover && active.length > 0,
    dismiss: () =>
      setState((now) => ({
        ...now,
        until: null,
        dismissed: new Set([...now.dismissed, ...active.map((alert) => alert.key)]),
      })),
    sound,
  };
}
export type TvIncidentsNow = ReturnType<typeof useIncidents>;

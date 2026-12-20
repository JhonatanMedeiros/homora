import { removeStorage } from '@/lib/app-storage';
import { queryClient } from '@/lib/server-state';
import { resetAppearanceStore } from '@/features/settings/appearance/index';
import { initInterfaceStyle } from '@/hooks/use-interface-style';
import { initTheme } from '@/hooks/use-theme';
import { notifyViewPreferences } from '@/hooks/use-view-preferences';
import { MINUTE_MS, SimulationClock } from '../clock';
import type { ScenarioId } from '../types';
import {
  invalidateMonitoringQueries,
  simulateServiceEvent,
  tickSimulatedMetrics,
  type SimulatedEventKind,
  type SimulatedEventResult,
} from './monitoring-sim';
import {
  clearAllPlaygroundPersistence,
  loadPlaygroundPersistence,
  readResetEpoch,
  RESET_EPOCH_KEY,
  savePlaygroundPersistence,
} from './persistence';
export { PLAYGROUND_STORAGE_PREFIX } from './persistence';
import { PlaygroundStore } from './store';

export type StorageHealth = 'persisted' | 'memory-only';

export type ControllerSnapshot = {
  scenarioId: ScenarioId;
  storageHealth: StorageHealth;
  storageWarning: 'corrupted' | 'memory-only' | 'reset-other-tab' | null;
  tourDismissed: boolean;
  clockPaused: boolean;
  clockNow: number;
  revision: number;
};

/**
 * Coordinates PlaygroundStore with versioned browser persistence, cross-tab reset protection,
 * and React Query cache invalidation on scenario switch or reset.
 */
export class PlaygroundController {
  readonly store: PlaygroundStore;
  private resetEpoch = 0;
  private storageHealth: StorageHealth = 'persisted';
  private storageWarning: ControllerSnapshot['storageWarning'] = null;
  private tourDismissed = false;
  private clockPaused = false;
  private revision = 0;
  private persistTimer: ReturnType<typeof setTimeout> | null = null;
  private tickTimer: ReturnType<typeof setInterval> | null = null;
  private readonly listeners = new Set<() => void>();
  private snapshotCache: ControllerSnapshot;
  private unsubscribeStore: () => void;
  private storageListener: ((event: StorageEvent) => void) | null = null;
  private visibilityListener: (() => void) | null = null;

  constructor(
    store?: PlaygroundStore,
    options?: { enablePersistence?: boolean; initialNow?: number },
  ) {
    this.store =
      store ??
      new PlaygroundStore(
        options?.initialNow === undefined
          ? undefined
          : { clock: new SimulationClock(options.initialNow) },
      );
    const enablePersistence = options?.enablePersistence !== false;

    if (enablePersistence) {
      const loaded = loadPlaygroundPersistence();
      if (loaded.status === 'ok') {
        this.resetEpoch = loaded.data.resetEpoch;
        for (const [id, state] of Object.entries(loaded.data.scenarios)) {
          if (state) this.store.importState(id as ScenarioId, state);
        }
        this.store.switchScenario(loaded.data.activeScenario);
        this.tourDismissed = loaded.data.tourDismissed;
      } else if (loaded.status === 'corrupted') {
        this.storageWarning = 'corrupted';
        this.resetEpoch = clearAllPlaygroundPersistence();
      } else {
        this.resetEpoch = loaded.resetEpoch;
      }
    }

    this.snapshotCache = this.buildSnapshot();

    this.unsubscribeStore = this.store.subscribe(() => {
      this.revision += 1;
      if (enablePersistence) this.schedulePersist();
      this.emit();
    });

    if (enablePersistence && typeof window !== 'undefined') {
      this.storageListener = (event: StorageEvent) => {
        if (event.key !== RESET_EPOCH_KEY) return;
        const latestEpoch = readResetEpoch();
        if (latestEpoch > this.resetEpoch) {
          this.cancelPendingPersist();
          this.resetEpoch = latestEpoch;
          this.tourDismissed = false;
          this.storageWarning = 'reset-other-tab';
          this.store.resetAll('home-starter');
          void this.resetUiCaches();
          this.emit();
        }
      };
      window.addEventListener('storage', this.storageListener);
    }
  }

  private buildSnapshot(): ControllerSnapshot {
    return {
      scenarioId: this.store.getScenarioId(),
      storageHealth: this.storageHealth,
      storageWarning: this.storageWarning,
      tourDismissed: this.tourDismissed,
      clockPaused: this.clockPaused,
      clockNow: this.store.clock.now(),
      revision: this.revision,
    };
  }

  getSnapshot = (): ControllerSnapshot => this.snapshotCache;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  private emit() {
    this.snapshotCache = this.buildSnapshot();
    for (const listener of this.listeners) listener();
  }

  private cancelPendingPersist() {
    if (this.persistTimer !== null) {
      clearTimeout(this.persistTimer);
      this.persistTimer = null;
    }
  }

  private schedulePersist() {
    this.cancelPendingPersist();
    this.persistTimer = setTimeout(() => {
      this.persistTimer = null;
      this.persistNow();
    }, 120);
  }

  persistNow(): boolean {
    const result = savePlaygroundPersistence({
      resetEpoch: this.resetEpoch,
      activeScenario: this.store.getScenarioId(),
      tourDismissed: this.tourDismissed,
      scenarios: this.store.exportStates(),
    });
    if (!result.ok) {
      if (result.reason === 'stale-epoch') {
        this.resetEpoch = readResetEpoch();
        this.storageWarning = 'reset-other-tab';
        this.store.resetAll('home-starter');
        void this.resetUiCaches();
        this.emit();
        return false;
      }
      this.storageHealth = 'memory-only';
      this.storageWarning = 'memory-only';
      this.emit();
      return false;
    }
    return true;
  }

  markStorageWriteFailed = (): void => {
    if (this.storageHealth !== 'memory-only') {
      this.storageHealth = 'memory-only';
      this.storageWarning = 'memory-only';
      this.emit();
    }
  };

  clearWarning = (): void => {
    if (this.storageWarning && this.storageWarning !== 'memory-only') {
      this.storageWarning = null;
      this.emit();
    }
  };

  setTourDismissed(dismissed: boolean): void {
    this.tourDismissed = dismissed;
    this.persistNow();
    this.emit();
  }

  private async resetUiCaches() {
    removeStorage('homora-page');
    await queryClient.cancelQueries();
    queryClient.clear();
    resetAppearanceStore();
  }

  async switchScenario(id: ScenarioId): Promise<void> {
    if (id === this.store.getScenarioId()) return;
    await this.resetUiCaches();
    this.store.switchScenario(id);
    this.persistNow();
    this.emit();
  }

  async resetCurrentScenario(): Promise<void> {
    this.cancelPendingPersist();
    await this.resetUiCaches();
    this.store.resetScenario();
    this.persistNow();
    this.emit();
  }

  async clearAllData(): Promise<void> {
    this.cancelPendingPersist();
    this.resetEpoch = clearAllPlaygroundPersistence();
    this.tourDismissed = false;
    this.storageWarning = null;
    await this.resetUiCaches();
    initTheme();
    initInterfaceStyle();
    notifyViewPreferences();
    this.store.resetAll('home-starter');
    this.emit();
  }

  async invalidateMonitoring(): Promise<void> {
    await invalidateMonitoringQueries();
  }

  async simulateEvent(
    serviceId: number,
    kind: SimulatedEventKind,
  ): Promise<SimulatedEventResult | null> {
    const result = simulateServiceEvent(this.store, serviceId, kind);
    if (result) {
      this.persistNow();
      await this.invalidateMonitoring();
    }
    return result;
  }

  async advanceClock(stepMs: number = 5 * MINUTE_MS): Promise<number> {
    const next = tickSimulatedMetrics(this.store, stepMs);
    this.revision += 1;
    this.emit();
    await this.invalidateMonitoring();
    return next;
  }

  setClockPaused(paused: boolean): void {
    this.clockPaused = paused;
    this.emit();
  }

  /**
   * Starts periodic browser-only metric ticks. Automatically pauses when the browser tab is hidden
   * and avoids persisting ephemeral ticks to localStorage.
   */
  startClockLoop(intervalMs = 20_000, stepMs: number = MINUTE_MS): void {
    this.stopClockLoop();
    const runTick = () => {
      if (this.clockPaused) return;
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      tickSimulatedMetrics(this.store, stepMs);
      this.revision += 1;
      this.emit();
      void this.invalidateMonitoring();
    };
    this.tickTimer = setInterval(runTick, intervalMs);
    if (typeof document !== 'undefined') {
      this.visibilityListener = () => {
        if (document.visibilityState === 'visible' && !this.clockPaused) {
          void this.invalidateMonitoring();
        }
      };
      document.addEventListener('visibilitychange', this.visibilityListener);
    }
  }

  stopClockLoop(): void {
    if (this.tickTimer !== null) {
      clearInterval(this.tickTimer);
      this.tickTimer = null;
    }
    if (this.visibilityListener && typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.visibilityListener);
      this.visibilityListener = null;
    }
  }

  dispose(): void {
    this.stopClockLoop();
    this.cancelPendingPersist();
    this.unsubscribeStore();
    if (this.storageListener && typeof window !== 'undefined') {
      window.removeEventListener('storage', this.storageListener);
    }
  }
}

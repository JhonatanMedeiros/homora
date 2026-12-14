import { SimulationClock } from '../clock';
import { buildHomeStarter } from '../fixtures/home-starter';
import type { ScenarioBuilder, ScenarioId, ScenarioState } from '../types';

const defaultBuilders: Partial<Record<ScenarioId, ScenarioBuilder>> = {
  'home-starter': buildHomeStarter,
};

function cloneState<T>(value: T): T {
  return structuredClone(value);
}

/**
 * In-memory simulation store holding scenario-scoped states and a controllable clock.
 * Switching scenarios never shares mutable object references or overlapping IDs.
 */
export class PlaygroundStore {
  readonly clock: SimulationClock;
  private readonly builders: Partial<Record<ScenarioId, ScenarioBuilder>>;
  private readonly states = new Map<ScenarioId, ScenarioState>();
  private activeScenario: ScenarioId;
  private readonly listeners = new Set<() => void>();

  constructor(options?: {
    clock?: SimulationClock;
    initialScenario?: ScenarioId;
    builders?: Partial<Record<ScenarioId, ScenarioBuilder>>;
  }) {
    this.clock = options?.clock ?? new SimulationClock();
    this.builders = { ...defaultBuilders, ...options?.builders };
    this.activeScenario = options?.initialScenario ?? 'home-starter';
    this.ensureScenario(this.activeScenario);
  }

  getScenarioId(): ScenarioId {
    return this.activeScenario;
  }

  getState(id: ScenarioId = this.activeScenario): ScenarioState {
    return this.ensureScenario(id);
  }

  private ensureScenario(id: ScenarioId): ScenarioState {
    const existing = this.states.get(id);
    if (existing) return existing;
    const builder = this.builders[id] ?? buildHomeStarter;
    const created = builder(this.clock.now());
    this.states.set(id, created);
    return created;
  }

  switchScenario(id: ScenarioId): ScenarioState {
    this.activeScenario = id;
    const state = this.ensureScenario(id);
    this.emit();
    return state;
  }

  resetScenario(id: ScenarioId = this.activeScenario): ScenarioState {
    const builder = this.builders[id] ?? buildHomeStarter;
    const fresh = builder(this.clock.now());
    this.states.set(id, fresh);
    this.emit();
    return fresh;
  }

  resetAll(initialScenario: ScenarioId = 'home-starter'): ScenarioState {
    this.states.clear();
    this.activeScenario = initialScenario;
    const fresh = this.ensureScenario(initialScenario);
    this.emit();
    return fresh;
  }

  mutate<Result>(updater: (state: ScenarioState, now: number) => Result): Result {
    const state = this.ensureScenario(this.activeScenario);
    const result = updater(state, this.clock.now());
    this.emit();
    return result;
  }

  allocateId(): number {
    const state = this.ensureScenario(this.activeScenario);
    state.nextId += 1;
    return state.nextId;
  }

  exportStates(): Record<string, ScenarioState> {
    const out: Record<string, ScenarioState> = {};
    for (const [id, state] of this.states.entries()) out[id] = cloneState(state);
    return out;
  }

  importState(id: ScenarioId, state: ScenarioState): void {
    this.states.set(id, cloneState(state));
    this.emit();
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(): void {
    for (const listener of this.listeners) listener();
  }
}

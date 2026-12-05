import type { Incident, IncidentUpdate } from '@homora/shared';

/**
 * What modules announce to each other. Publishers do not know their subscribers, so a module
 * reacts to another without importing it or waiting for it to be created.
 */
export type DomainEvents = {
  /** A connection's settings or credentials changed: cached reads of it are stale. */
  'connection.changed': { connectionId: number };
  /** A connection was deleted: drop everything that refers to it. */
  'connection.deleted': { connectionId: number };
  /** A person opened a reported incident, or posted its resolving update. */
  'incident.reported': {
    kind: 'reported' | 'reported-resolved';
    incident: Incident;
    update: IncidentUpdate;
  };
  /**
   * An approved agent proposal wrote an incident: it opened a report, resolved one, or added a note
   * that changed neither.
   */
  'incident.proposed': {
    kind: 'reported' | 'resolved' | 'changed';
    serviceId: number;
    incidentId: number;
  };
  /** Incidents or monitors changed: overviews and the public page must be recomputed. */
  'monitor.changed': { serviceId?: number };
};

export type DomainEventName = keyof DomainEvents;
type Handler<E, K extends keyof E> = (payload: E[K]) => void;

export type EventBus<E = DomainEvents> = {
  /** Calls every subscriber in order, in the publisher's call stack and transaction. */
  publish<K extends keyof E>(name: K, payload: E[K]): void;
  /** Returns a function that removes the subscription. */
  subscribe<K extends keyof E>(name: K, handler: Handler<E, K>): () => void;
};

/**
 * A synchronous, typed event bus. Subscribers run during `publish`, so an event published inside a
 * database transaction is handled inside it, and a subscriber that throws fails the publisher as a
 * direct call would. Subscribers that must not interrupt the publisher catch their own errors.
 */
export function createEventBus<E = DomainEvents>(): EventBus<E> {
  const handlers = new Map<keyof E, Set<(payload: never) => void>>();
  return {
    publish(name, payload) {
      for (const handler of handlers.get(name) ?? []) (handler as Handler<E, typeof name>)(payload);
    },
    subscribe(name, handler) {
      const set = handlers.get(name) ?? new Set();
      handlers.set(name, set);
      const entry = handler as (payload: never) => void;
      set.add(entry);
      return () => set.delete(entry);
    },
  };
}

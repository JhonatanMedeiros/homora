import { describe, expect, it } from 'vitest';
import { createEventBus } from './events.js';

describe('domain event bus', () => {
  it('delivers typed events synchronously, in subscription order', () => {
    const bus = createEventBus();
    const seen: string[] = [];
    bus.subscribe('connection.deleted', ({ connectionId }) => seen.push(`a${connectionId}`));
    bus.subscribe('connection.deleted', ({ connectionId }) => seen.push(`b${connectionId}`));
    bus.publish('connection.deleted', { connectionId: 7 });
    seen.push('after');
    expect(seen).toEqual(['a7', 'b7', 'after']);
  });

  it('keeps events apart and stops delivering after unsubscribing', () => {
    const bus = createEventBus();
    const seen: number[] = [];
    const stop = bus.subscribe('connection.changed', ({ connectionId }) => seen.push(connectionId));
    bus.publish('connection.deleted', { connectionId: 1 });
    bus.publish('connection.changed', { connectionId: 2 });
    stop();
    bus.publish('connection.changed', { connectionId: 3 });
    expect(seen).toEqual([2]);
  });

  it('lets a failing subscriber fail the publisher, as a direct call would', () => {
    const bus = createEventBus();
    bus.subscribe('monitor.changed', () => {
      throw new Error('subscriber failed');
    });
    expect(() => bus.publish('monitor.changed', {})).toThrow('subscriber failed');
  });
});

import { useState, type FormEvent } from 'react';
import { capacity } from '@homora/contracts';
import { api } from '@/lib/api-client';
import { invalidate } from '@/lib/server-state';
import type { Metric } from './capacity-create-fields';
import { policyOf, presets } from './capacity-rule-values';

export type Created = (id: string, ruleFailed: boolean) => void;

/** The metric exists even if its default rule fails; the detail page then says so. */
async function addDefaultRule(id: string, intervalMs: number) {
  try {
    await api.request(capacity.configure, {
      params: { id },
      body: policyOf(presets[0].values, intervalMs),
    });
    return false;
  } catch {
    return true;
  }
}

export function useCapacityCreate(onCreated: Created) {
  const [source, setSource] = useState('');
  const [resource, setResource] = useState('host');
  const [name, setName] = useState('');
  const [metric, setMetric] = useState<Metric>('memory');
  const [seconds, setSeconds] = useState('60');
  const [withRule, setWithRule] = useState(true);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  async function add(event: FormEvent) {
    event.preventDefault();
    setFailed(false);
    setBusy(true);
    const [kind, sourceId] = source.split('|');
    const intervalMs = Number(seconds) * 1000;
    try {
      if ((kind !== 'agent' && kind !== 'integration-host') || !sourceId)
        throw new Error('Invalid source');
      const { id } = await api.request(capacity.create, {
        body: {
          sourceKind: kind,
          sourceId,
          resourceKey: resource.trim(),
          resourceName: name.trim(),
          metric,
          intervalMs,
        },
      });
      const ruleFailed = withRule && (await addDefaultRule(id, intervalMs));
      await invalidate(capacity.list);
      onCreated(id, ruleFailed);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }
  return {
    source,
    setSource,
    resource,
    setResource,
    name,
    setName,
    metric,
    setMetric,
    seconds,
    setSeconds,
    withRule,
    setWithRule,
    busy,
    failed,
    add,
  };
}

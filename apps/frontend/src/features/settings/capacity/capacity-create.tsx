import { useState, type FormEvent } from 'react';
import { capacity } from '@homora/contracts';
import { Button } from '@homora/ui/button';
import { FieldGroup } from '@homora/ui/field';
import { api } from '@/lib/api-client';
import { invalidate } from '@/lib/server-state';
import { t } from '@/i18n/index';
import type { SourceOption } from './capacity-import';
import {
  IntervalField,
  MetricField,
  NameField,
  ResourceField,
  SourceField,
  type Metric,
} from './capacity-create-fields';

type Options = { options: SourceOption[]; onError: () => void; clearError: () => void };
function useCapacityCreate({ onError, clearError }: Pick<Options, 'onError' | 'clearError'>) {
  const [source, setSource] = useState('');
  const [resource, setResource] = useState('host');
  const [name, setName] = useState('');
  const [metric, setMetric] = useState<Metric>('memory');
  const [seconds, setSeconds] = useState('60');
  const [busy, setBusy] = useState(false);
  async function add(event: FormEvent) {
    event.preventDefault();
    clearError();
    setBusy(true);
    const [kind, id] = source.split('|');
    try {
      if ((kind !== 'agent' && kind !== 'integration-host') || !id)
        throw new Error('Invalid source');
      await api.request(capacity.create, {
        body: {
          sourceKind: kind,
          sourceId: id,
          resourceKey: resource.trim(),
          resourceName: name.trim(),
          metric,
          intervalMs: Number(seconds) * 1000,
        },
      });
      await invalidate(capacity.list);
      setName('');
    } catch {
      onError();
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
    busy,
    add,
  };
}
export function CapacityCreateForm({ options, onError, clearError }: Options) {
  const form = useCapacityCreate({ onError, clearError });
  return (
    <form onSubmit={(event) => void form.add(event)} className="flex flex-col gap-4">
      <FieldGroup className="grid gap-4 sm:grid-cols-2">
        <SourceField
          value={form.source}
          set={form.setSource}
          setResource={form.setResource}
          options={options}
        />
        <NameField value={form.name} set={form.setName} />
        <MetricField value={form.metric} set={form.setMetric} />
        <ResourceField value={form.resource} set={form.setResource} source={form.source} />
        <IntervalField value={form.seconds} set={form.setSeconds} />
      </FieldGroup>
      <Button type="submit" className="w-fit" disabled={form.busy || !form.source}>
        {t('capacitySettings.add')}
      </Button>
    </form>
  );
}

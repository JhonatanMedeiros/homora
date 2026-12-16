import { knowledge, type KnowledgeMonitor, type ResolutionQuery } from '@homora/contracts';
import { INSIGHT_WINDOWS, KNOWLEDGE_CAUSES, KNOWLEDGE_LIMITS } from '@homora/shared';
import { Field, FieldLabel } from '@homora/ui/field';
import { Input } from '@homora/ui/input';
import { FormSelect, FormSelectOption } from '@/components/form-select';
import { t } from '@/i18n/index';
import { useApiQuery } from '@/lib/server-state';
export type MemoryFilters = Pick<
  ResolutionQuery,
  'q' | 'monitorId' | 'monitorUid' | 'cause' | 'days'
>;

type Change = (part: MemoryFilters) => void;

/** A monitor that still exists is picked by id; a removed one only by what its records kept. */
const monitorValue = (monitor: Pick<KnowledgeMonitor, 'id' | 'uid'>) =>
  monitor.id === null ? `uid:${monitor.uid}` : `id:${monitor.id}`;

export function MonitorFilter({
  value,
  onChange,
  removed = true,
}: {
  value: string;
  onChange: (value: string) => void;
  /** Offers the monitors that are gone, for lists that still hold their records. */
  removed?: boolean;
}) {
  const { data } = useApiQuery(knowledge.monitors);
  const monitors = (data?.monitors ?? []).filter((monitor) => removed || monitor.id !== null);
  return (
    <Field>
      <FieldLabel htmlFor="knowledge-monitor">{t('knowledge.filter.monitor')}</FieldLabel>
      <FormSelect
        id="knowledge-monitor"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        <FormSelectOption value="">{t('knowledge.filter.anyMonitor')}</FormSelectOption>
        {monitors.map((monitor) => (
          <FormSelectOption key={monitorValue(monitor)} value={monitorValue(monitor)}>
            {monitor.id === null
              ? t('knowledge.filter.removedMonitor', { name: monitor.name })
              : monitor.name}
          </FormSelectOption>
        ))}
      </FormSelect>
    </Field>
  );
}

const monitorFilter = (value: string): MemoryFilters => ({
  monitorId: value.startsWith('id:') ? Number(value.slice(3)) : undefined,
  monitorUid: value.startsWith('uid:') ? value.slice(4) : undefined,
});

function CauseFilter({ filters, onChange }: { filters: MemoryFilters; onChange: Change }) {
  return (
    <Field>
      <FieldLabel htmlFor="knowledge-cause">{t('knowledge.cause')}</FieldLabel>
      <FormSelect
        id="knowledge-cause"
        value={filters.cause ?? ''}
        onChange={(event) =>
          onChange({ cause: KNOWLEDGE_CAUSES.find((cause) => cause === event.target.value) })
        }
      >
        <FormSelectOption value="">{t('knowledge.filter.anyCause')}</FormSelectOption>
        {KNOWLEDGE_CAUSES.map((cause) => (
          <FormSelectOption key={cause} value={cause}>
            {t(`knowledge.cause.${cause}`)}
          </FormSelectOption>
        ))}
      </FormSelect>
    </Field>
  );
}

function PeriodFilter({ filters, onChange }: { filters: MemoryFilters; onChange: Change }) {
  return (
    <Field>
      <FieldLabel htmlFor="knowledge-period">{t('knowledge.filter.period')}</FieldLabel>
      <FormSelect
        id="knowledge-period"
        value={String(filters.days ?? '')}
        onChange={(event) =>
          onChange({ days: event.target.value ? Number(event.target.value) : undefined })
        }
      >
        <FormSelectOption value="">{t('knowledge.filter.anyPeriod')}</FormSelectOption>
        {INSIGHT_WINDOWS.map((days) => (
          <FormSelectOption key={days} value={String(days)}>
            {t('knowledge.filter.days', { count: days })}
          </FormSelectOption>
        ))}
      </FormSelect>
    </Field>
  );
}

export function MemoryFilterFields({
  filters,
  onChange,
}: {
  filters: MemoryFilters;
  onChange: Change;
}) {
  const monitor = filters.monitorUid
    ? `uid:${filters.monitorUid}`
    : filters.monitorId === undefined
      ? ''
      : `id:${String(filters.monitorId)}`;
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <Field>
        <FieldLabel htmlFor="knowledge-search">{t('knowledge.search')}</FieldLabel>
        <Input
          id="knowledge-search"
          type="search"
          maxLength={KNOWLEDGE_LIMITS.search}
          value={filters.q ?? ''}
          onChange={(event) => onChange({ q: event.target.value || undefined })}
        />
      </Field>
      <MonitorFilter value={monitor} onChange={(value) => onChange(monitorFilter(value))} />
      <CauseFilter filters={filters} onChange={onChange} />
      <PeriodFilter filters={filters} onChange={onChange} />
    </div>
  );
}

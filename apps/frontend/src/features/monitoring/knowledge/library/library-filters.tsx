import type { RunbookQuery } from '@homora/contracts';
import { KNOWLEDGE_LIMITS } from '@homora/shared';
import { Field, FieldLabel } from '@homora/ui/field';
import { Input } from '@homora/ui/input';
import { FormSelect, FormSelectOption } from '@/components/form-select';
import { t } from '@/i18n/index';
import { MonitorFilter } from './memory-filters';

export type LibraryFilters = Pick<RunbookQuery, 'q' | 'monitorId' | 'archived'>;

export function LibraryFilterFields({
  filters,
  onChange,
}: {
  filters: LibraryFilters;
  onChange: (part: LibraryFilters) => void;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <Field>
        <FieldLabel htmlFor="runbook-search">{t('knowledge.library.search')}</FieldLabel>
        <Input
          id="runbook-search"
          type="search"
          maxLength={KNOWLEDGE_LIMITS.search}
          value={filters.q ?? ''}
          onChange={(event) => onChange({ q: event.target.value || undefined })}
        />
      </Field>
      <MonitorFilter
        removed={false}
        value={filters.monitorId === undefined ? '' : `id:${String(filters.monitorId)}`}
        onChange={(value) =>
          onChange({ monitorId: value.startsWith('id:') ? Number(value.slice(3)) : undefined })
        }
      />
      <Field>
        <FieldLabel htmlFor="runbook-state">{t('knowledge.library.state')}</FieldLabel>
        <FormSelect
          id="runbook-state"
          value={filters.archived ?? 'false'}
          onChange={(event) =>
            onChange({ archived: event.target.value === 'true' ? 'true' : undefined })
          }
        >
          <FormSelectOption value="false">{t('knowledge.library.active')}</FormSelectOption>
          <FormSelectOption value="true">{t('knowledge.library.archived')}</FormSelectOption>
        </FormSelect>
      </Field>
    </div>
  );
}

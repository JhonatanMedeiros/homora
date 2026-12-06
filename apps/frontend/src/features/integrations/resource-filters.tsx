import { RotateCw } from 'lucide-react';
import type { ResourceState, ResourceType } from '@homora/integrations';
import { Button } from '@homora/ui/button';
import { Input } from '@homora/ui/input';
import { Spinner } from '@homora/ui/spinner';
import { FormSelect, FormSelectOption } from '@/components/form-select';
import { t } from '@/i18n';

const STATES: ResourceState[] = ['running', 'degraded', 'stopped', 'unknown'];
const TYPES: ResourceType[] = ['application', 'service'];

/** Search, type and state filters of the inventory, and the button that reads it again. */
export function ResourceFilters({
  query,
  type,
  state,
  refreshing,
  onQuery,
  onType,
  onState,
  onRefresh,
}: {
  query: string;
  type: string;
  state: string;
  refreshing: boolean;
  onQuery: (query: string) => void;
  onType: (type: string) => void;
  onState: (state: string) => void;
  onRefresh: () => void;
}) {
  return (
    <div className="flex flex-wrap items-end gap-2">
      <div className="min-w-48 flex-1">
        <Input
          type="search"
          aria-label={t('resources.search')}
          placeholder={t('resources.search')}
          value={query}
          onChange={(event) => onQuery(event.target.value)}
        />
      </div>
      <div className="w-40">
        <FormSelect
          aria-label={t('resources.filterType')}
          value={type}
          onChange={(e) => onType(e.target.value)}
        >
          <FormSelectOption value="all">{t('resources.allTypes')}</FormSelectOption>
          {TYPES.map((item) => (
            <FormSelectOption key={item} value={item}>
              {t(item === 'application' ? 'resources.type.application' : 'resources.type.service')}
            </FormSelectOption>
          ))}
        </FormSelect>
      </div>
      <div className="w-44">
        <FormSelect
          aria-label={t('resources.filterState')}
          value={state}
          onChange={(e) => onState(e.target.value)}
        >
          <FormSelectOption value="all">{t('resources.allStates')}</FormSelectOption>
          {STATES.map((item) => (
            <FormSelectOption key={item} value={item}>
              {t(`resources.state.${item}`)}
            </FormSelectOption>
          ))}
        </FormSelect>
      </div>
      <Button type="button" variant="outline" disabled={refreshing} onClick={() => onRefresh()}>
        {refreshing ? <Spinner data-icon="inline-start" /> : <RotateCw data-icon="inline-start" />}
        {t('resources.refresh')}
      </Button>
    </div>
  );
}

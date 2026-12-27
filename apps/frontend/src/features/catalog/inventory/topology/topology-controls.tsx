import { Input } from '@homora/ui/input';
import { ToggleGroup, ToggleGroupItem } from '@homora/ui/toggle-group';
import { TOPOLOGY_VIEWS } from '@homora/shared';
import { t } from '@/i18n';
import { DISPLAYS, type TopologyFilters } from './use-topology-filters';

function Choice<T extends string>({
  label,
  value,
  options,
  name,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly T[];
  name: (option: T) => string;
  onChange: (value: string) => void;
}) {
  return (
    <ToggleGroup
      type="single"
      variant="outline"
      aria-label={label}
      value={value}
      // Pressing the chosen one again keeps it: there is always one view.
      onValueChange={(next) => next && onChange(next)}
    >
      {options.map((option) => (
        <ToggleGroupItem key={option} value={option} className="pointer-coarse:h-11">
          {name(option)}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}

export function TopologyControls({ filters }: { filters: TopologyFilters }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Choice
        label={t('topo.view')}
        value={filters.view}
        options={TOPOLOGY_VIEWS}
        name={(view) => t(`topo.view.${view}`)}
        onChange={(view) => filters.set('view', view)}
      />
      <Choice
        label={t('topo.as')}
        value={filters.display}
        options={DISPLAYS}
        name={(display) => t(`topo.as.${display}`)}
        onChange={(display) => filters.set('as', display)}
      />
      <Input
        type="search"
        aria-label={t('topo.search')}
        placeholder={t('topo.search')}
        value={filters.search}
        onChange={(event) => filters.set('q', event.target.value)}
        className="w-full sm:w-64 pointer-coarse:h-11"
      />
    </div>
  );
}

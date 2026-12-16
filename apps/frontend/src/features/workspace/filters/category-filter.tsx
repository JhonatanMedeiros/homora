import { FormSelect, FormSelectOption } from '@homora/ui/form-select';
import { Toggle } from '@homora/ui/toggle';
import { t } from '@/i18n/index';

type Props = {
  mobile: boolean;
  categories: string[];
  selected: string | null;
  counts: (category: string | null) => number;
  onSelect: (category: string | null) => void;
};

export function CategoryFilter({ mobile, categories, selected, counts, onSelect }: Props) {
  if (mobile)
    return (
      <FormSelect
        aria-label={t('rail.groups')}
        value={selected ?? ''}
        onChange={(event) => onSelect(event.target.value || null)}
      >
        <FormSelectOption value="">
          {t('homeview.allGroups')} ({counts(null)})
        </FormSelectOption>
        {categories.map((category) => (
          <FormSelectOption key={category} value={category}>
            {category} ({counts(category)})
          </FormSelectOption>
        ))}
      </FormSelect>
    );
  return (
    <div role="group" aria-label={t('filter.byCategory')} className="flex flex-wrap gap-1">
      {[null, ...categories].map((category) => (
        <Toggle
          key={category === null ? '__all__' : `category:${category}`}
          variant="default"
          size="sm"
          pressed={selected === category}
          onPressedChange={() => onSelect(category)}
          className="shrink-0 whitespace-nowrap text-sm font-medium pointer-coarse:h-11 pointer-coarse:min-w-11 text-muted-foreground transition-colors duration-150 data-[state=on]:bg-accent data-[state=on]:text-accent-foreground"
        >
          {category ?? t('filter.all')}
          <small aria-hidden="true" className="font-mono text-xs opacity-80">
            {counts(category)}
          </small>
        </Toggle>
      ))}
    </div>
  );
}

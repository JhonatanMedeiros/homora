import { Label } from '@homora/ui/label';
import { Checkbox } from '@homora/ui/checkbox';
import type { Ref } from '@/features/workspace/tv/profile';

type Props = {
  legend: string;
  options: Ref[];
  selected: Ref[];
  onChange: (selected: Ref[]) => void;
};

/** A choice of pages, groups, services or widgets, kept as references with their names. */
export function RefChecklist({ legend, options, selected, onChange }: Props) {
  const checked = (option: Ref) =>
    selected.some((ref) => (ref.id > 0 ? ref.id === option.id : ref.name === option.name));
  const toggle = (option: Ref, on: boolean) =>
    onChange(
      on
        ? [...selected, { id: option.id, name: option.name }]
        : selected.filter((ref) => (ref.id > 0 ? ref.id !== option.id : ref.name !== option.name)),
    );
  return (
    <fieldset>
      <legend className="mb-1 text-sm font-medium">{legend}</legend>
      <div className="flex max-h-40 flex-col gap-1 overflow-y-auto rounded-lg border p-2">
        {options.map((option) => (
          <Label key={option.id} className="flex items-center gap-2 text-sm">
            <Checkbox
              checked={checked(option)}
              onCheckedChange={(on) => toggle(option, on === true)}
            />
            <span className="min-w-0 truncate">{option.name}</span>
          </Label>
        ))}
      </div>
    </fieldset>
  );
}

import { Button } from '@homora/ui/button';
import { Checkbox } from '@homora/ui/checkbox';
import { FieldLabel } from '@homora/ui/field';
import { t } from '@/i18n/index';

function Choice({
  name,
  checked,
  onChange,
}: {
  name: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    // The box sits inside its label, so the whole row is the target.
    <FieldLabel className="items-center gap-2 break-words pointer-coarse:min-h-11">
      <Checkbox checked={checked} onCheckedChange={(value) => onChange(value === true)} />
      {name}
    </FieldLabel>
  );
}

export function LabelPicker({
  items,
  chosen,
  onChange,
}: {
  items: readonly { uid: string; name: string }[];
  chosen: ReadonlySet<string>;
  onChange: (chosen: ReadonlySet<string>) => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onChange(new Set(items.map((item) => item.uid)))}
        >
          {t('inventory.labels.all')}
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={() => onChange(new Set())}>
          {t('inventory.labels.none')}
        </Button>
      </div>
      <ul className="grid max-h-72 gap-2 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => (
          <li key={item.uid}>
            <Choice
              name={item.name}
              checked={chosen.has(item.uid)}
              onChange={(checked) => {
                const next = new Set(chosen);
                if (checked) next.add(item.uid);
                else next.delete(item.uid);
                onChange(next);
              }}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}

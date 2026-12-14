import { knowledge } from '@homora/contracts';
import { Checkbox } from '@homora/ui/checkbox';
import { Label } from '@homora/ui/label';
import { t } from '@/i18n';
import { useApiQuery } from '@/lib/server-state';

/** The services and probes a runbook is about. */
export function MonitorPicker({
  selected,
  onChange,
}: {
  selected: number[];
  onChange: (ids: number[]) => void;
}) {
  const { data } = useApiQuery(knowledge.monitors);
  const monitors = (data?.monitors ?? []).filter((monitor) => monitor.id !== null);
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-sm font-semibold">{t('knowledge.editor.monitors')}</legend>
      {monitors.length === 0 && (
        <p className="text-sm text-muted-foreground">{t('knowledge.editor.noMonitors')}</p>
      )}
      <ul className="grid max-h-56 gap-2 overflow-y-auto sm:grid-cols-2">
        {monitors.map((monitor) => {
          const id = monitor.id!;
          return (
            <li key={id} className="flex items-center gap-2">
              <Checkbox
                id={`bind-${id}`}
                checked={selected.includes(id)}
                onCheckedChange={(checked) =>
                  onChange(
                    checked === true ? [...selected, id] : selected.filter((item) => item !== id),
                  )
                }
              />
              <Label htmlFor={`bind-${id}`} className="min-w-0 break-words">
                {monitor.name}
              </Label>
            </li>
          );
        })}
      </ul>
    </fieldset>
  );
}

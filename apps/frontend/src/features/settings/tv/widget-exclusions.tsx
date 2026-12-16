import { Label } from '@homora/ui/label';
import { pageWidgets } from '@homora/contracts';
import { Checkbox } from '@homora/ui/checkbox';
import { allows } from '@/features/workspace/tv/privacy';
import type { TvPrivacy } from '@/features/workspace/tv/profile';
import { widgetAccess } from '@/features/workspace/tv/widget-policy';
import { useApiQuery } from '@/lib/server-state';
import { getWidgetUI } from '@/lib/widget-ui';
import { t, tOr } from '@/i18n';

/** Which page widgets stay out and why, with the choice for those that can be let in. */
export function WidgetExclusions({
  privacy,
  onChange,
}: {
  privacy: TvPrivacy;
  onChange: (widgets: TvPrivacy['widgets']) => void;
}) {
  const { data } = useApiQuery(pageWidgets.list);
  const selected = new Set(privacy.widgets.map((ref) => ref.id));
  const rows = (data ?? []).flatMap((widget) => {
    const { access, needs } = widgetAccess(widget, privacy);
    const picked = selected.has(widget.id) && access === 'shown';
    if (access !== 'hidden' && !picked) return [];
    const ui = getWidgetUI(widget.type);
    const name = widget.name || (ui ? tOr(ui.name, ui.name) : widget.type);
    // Only what Homora does not classify is chosen one by one, and only once integrations are on.
    const selectable = picked || (needs === 'unknown' && allows(privacy, 'integrations'));
    return [{ widget, name, needs, picked, selectable }];
  });
  if (rows.length === 0) return null;
  return (
    <fieldset className="flex flex-col gap-1">
      <legend className="mb-1 text-sm font-medium">{t('tvSetup.privacy.widgets')}</legend>
      {rows.map(({ widget, name, needs, picked, selectable }) => (
        <Label key={widget.id} className="flex items-start gap-2 text-sm">
          {selectable && (
            <Checkbox
              checked={picked}
              onCheckedChange={(on) =>
                onChange(
                  on === true
                    ? [...privacy.widgets, { id: widget.id, name: widget.name }]
                    : privacy.widgets.filter((ref) => ref.id !== widget.id),
                )
              }
            />
          )}
          <span>
            {name}{' '}
            <span className="text-muted-foreground">
              — {picked ? t('tvSetup.privacy.selected') : t(`tvSetup.privacy.needs.${needs!}`)}
            </span>
          </span>
        </Label>
      ))}
    </fieldset>
  );
}

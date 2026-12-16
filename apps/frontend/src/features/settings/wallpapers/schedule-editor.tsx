import { Plus } from 'lucide-react';
import {
  PLAN_RULES_MAX,
  type Appearance,
  type AssetFacts,
  type LibraryEntry,
  type WallpaperChoice,
  type WallpaperPlan,
  type WallpaperSchedules,
} from '@homora/shared';
import { Button } from '@homora/ui/button';
import { CheckboxLabel } from '@/components/checkbox-label';
import { t } from '@/i18n';
import { ChoiceFields } from './choice-fields';
import { RuleCard } from './rule-card';
import { ScheduleFields, type WeatherWidget } from './schedule-fields';
import { ScheduleStatus } from './schedule-status';
import { moved, newPlan, newRule, readableChoice, unreadableChoice } from './wallpaper-draft';

type Props = {
  plan: WallpaperPlan | undefined;
  look: Appearance;
  assets: AssetFacts[];
  library: readonly LibraryEntry[];
  weather: WallpaperSchedules['weather'];
  widgets: readonly WeatherWidget[];
  onChange: (plan: WallpaperPlan | null) => void;
};

export function ScheduleEditor({ plan, look, assets, library, weather, widgets, onChange }: Props) {
  const pick = (asset: string) => readableChoice(asset, look, assets);
  const unreadable = (choice: WallpaperChoice) => unreadableChoice(choice, look, assets);
  const first = library[0]?.id;
  if (!plan)
    return (
      <div className="flex flex-col items-start gap-2">
        <Button
          type="button"
          variant="outline"
          className="pointer-coarse:h-11"
          disabled={!first}
          onClick={() => first && onChange(newPlan(pick(first)))}
        >
          <Plus data-icon="inline-start" />
          {t('wallpapers.addSchedule')}
        </Button>
        {!first && <p className="text-sm text-muted-foreground">{t('wallpapers.needPicture')}</p>}
      </div>
    );
  const rules = (next: WallpaperPlan['rules']) =>
    // Without rules there is nothing to schedule.
    onChange(next.length > 0 ? { ...plan, rules: next } : null);
  const fallbackName = t('wallpapers.fallback');
  return (
    <div className="flex flex-col gap-3">
      <ScheduleStatus plan={plan} look={look} assets={assets} weather={weather} library={library} />
      <p className="text-sm text-muted-foreground">{t('wallpapers.rulesHint')}</p>
      <ol aria-label={t('wallpapers.rules')} className="flex flex-col gap-3">
        {plan.rules.map((rule, index) => (
          <RuleCard
            // Rules have no identity of their own; their place is what names them.
            // oxlint-disable-next-line react/no-array-index-key -- the place is the identity
            key={index}
            number={index + 1}
            rule={rule}
            library={library}
            first={index === 0}
            last={index === plan.rules.length - 1}
            pick={pick}
            unreadable={unreadable}
            onChange={(next) =>
              rules(plan.rules.map((current, at) => (at === index ? next : current)))
            }
            onMove={(step) => rules(moved(plan.rules, index, step))}
            onRemove={() => rules(plan.rules.filter((_, at) => at !== index))}
          />
        ))}
      </ol>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          className="pointer-coarse:h-11"
          disabled={!first || plan.rules.length >= PLAN_RULES_MAX}
          onClick={() => first && rules([...plan.rules, newRule(pick(first))])}
        >
          <Plus data-icon="inline-start" />
          {t('wallpapers.addRule')}
        </Button>
        <Button
          type="button"
          variant="ghost"
          className="pointer-coarse:h-11"
          onClick={() => onChange(null)}
        >
          {t('wallpapers.removeSchedule')}
        </Button>
      </div>
      <div className="flex flex-col gap-2 rounded-lg border p-3">
        <CheckboxLabel
          id="wallpaper-fallback"
          checked={plan.fallback !== null}
          disabled={!first}
          onChange={(checked) =>
            onChange({ ...plan, fallback: checked && first ? pick(first) : null })
          }
        >
          {t('wallpapers.fallbackOwn')}
        </CheckboxLabel>
        {plan.fallback ? (
          <ChoiceFields
            name={fallbackName}
            choice={plan.fallback}
            library={library}
            unreadable={unreadable(plan.fallback)}
            onChange={(fallback) => onChange({ ...plan, fallback })}
          />
        ) : (
          <p className="text-sm text-muted-foreground">{t('wallpapers.fallbackLook')}</p>
        )}
      </div>
      <ScheduleFields plan={plan} widgets={widgets} onChange={onChange} />
    </div>
  );
}

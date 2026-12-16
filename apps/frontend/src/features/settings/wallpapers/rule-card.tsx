import { Label } from '@homora/ui/label';
import { ArrowDown, ArrowUp, Plus, Trash2, X } from 'lucide-react';
import {
  ROTATION_MAX_MINUTES,
  ROTATION_MIN_MINUTES,
  RULE_WALLPAPERS_MAX,
  parseWallpaperRule,
  type LibraryEntry,
  type WallpaperChoice,
  type WallpaperRule,
} from '@homora/shared';
import { Button } from '@homora/ui/button';
import { Input } from '@homora/ui/input';
import { t } from '@/i18n';
import { ChoiceFields } from './choice-fields';
import { ConditionFields } from './condition-fields';
import { IconAction } from './icon-action';
import { moved } from './wallpaper-draft';

const DEFAULT_ROTATION = 30;

/** A rule with one picture has no interval; with more, it has one. */
function withWallpapers(rule: WallpaperRule, wallpapers: WallpaperChoice[]): WallpaperRule {
  const { everyMinutes, ...rest } = rule;
  return wallpapers.length === 1
    ? { ...rest, wallpapers }
    : { ...rest, wallpapers, everyMinutes: everyMinutes ?? DEFAULT_ROTATION };
}

export function RuleCard({
  number,
  rule,
  library,
  first,
  last,
  pick,
  unreadable,
  onChange,
  onMove,
  onRemove,
}: {
  number: number;
  rule: WallpaperRule;
  library: readonly LibraryEntry[];
  first: boolean;
  last: boolean;
  /** A readable way to show a library picture. */
  pick: (asset: string) => WallpaperChoice;
  unreadable: (choice: WallpaperChoice) => boolean;
  onChange: (rule: WallpaperRule) => void;
  onMove: (step: -1 | 1) => void;
  onRemove: () => void;
}) {
  const name = t('wallpapers.rule', { number });
  const many = rule.wallpapers.length > 1;
  return (
    <li aria-label={name} className="flex flex-col gap-3 rounded-lg border p-3">
      <div className="flex items-center gap-1">
        <h4 className="min-w-0 flex-1 text-sm font-medium">
          {t('wallpapers.ruleTitle', { number })}
        </h4>
        <IconAction
          label={t('wallpapers.moveUp', { name })}
          disabled={first}
          onClick={() => onMove(-1)}
        >
          <ArrowUp />
        </IconAction>
        <IconAction
          label={t('wallpapers.moveDown', { name })}
          disabled={last}
          onClick={() => onMove(1)}
        >
          <ArrowDown />
        </IconAction>
        <IconAction label={t('wallpapers.remove', { name })} onClick={onRemove}>
          <Trash2 />
        </IconAction>
      </div>
      <ConditionFields
        name={name}
        when={rule.when}
        onChange={(when) => onChange({ ...rule, when })}
      />
      <ul className="flex flex-col gap-2">
        {rule.wallpapers.map((choice, index) => {
          const picture = t('wallpapers.rulePicture', { rule: number, number: index + 1 });
          return (
            // Pictures have no identity of their own; the same one may appear twice.
            // oxlint-disable-next-line react/no-array-index-key -- the place is the identity
            <li key={index} className="flex items-center gap-1">
              <ChoiceFields
                name={picture}
                choice={choice}
                library={library}
                unreadable={unreadable(choice)}
                onChange={(next) =>
                  onChange(
                    withWallpapers(
                      rule,
                      rule.wallpapers.map((current, at) => (at === index ? next : current)),
                    ),
                  )
                }
              />
              {many && (
                <>
                  <IconAction
                    label={t('wallpapers.moveUp', { name: picture })}
                    disabled={index === 0}
                    onClick={() =>
                      onChange(withWallpapers(rule, moved(rule.wallpapers, index, -1)))
                    }
                  >
                    <ArrowUp />
                  </IconAction>
                  <IconAction
                    label={t('wallpapers.remove', { name: picture })}
                    onClick={() =>
                      onChange(
                        withWallpapers(
                          rule,
                          rule.wallpapers.filter((_, at) => at !== index),
                        ),
                      )
                    }
                  >
                    <X />
                  </IconAction>
                </>
              )}
            </li>
          );
        })}
      </ul>
      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          variant="outline"
          className="pointer-coarse:h-11"
          disabled={rule.wallpapers.length >= RULE_WALLPAPERS_MAX || library.length === 0}
          onClick={() =>
            onChange(withWallpapers(rule, [...rule.wallpapers, pick(library.at(-1)!.id)]))
          }
        >
          <Plus data-icon="inline-start" />
          {t('wallpapers.addRotation')}
        </Button>
        {many && (
          <Label className="flex items-center gap-2 text-sm">
            {t('wallpapers.every')}
            <Input
              type="number"
              className="w-24"
              min={ROTATION_MIN_MINUTES}
              max={ROTATION_MAX_MINUTES}
              value={rule.everyMinutes ?? ''}
              onChange={(event) =>
                onChange({ ...rule, everyMinutes: Math.trunc(Number(event.target.value)) })
              }
            />
            {t('wallpapers.minutes')}
          </Label>
        )}
      </div>
      {parseWallpaperRule(rule) === null && (
        <p role="alert" className="text-sm text-destructive">
          {t('wallpapers.ruleInvalid', { min: ROTATION_MIN_MINUTES })}
        </p>
      )}
    </li>
  );
}

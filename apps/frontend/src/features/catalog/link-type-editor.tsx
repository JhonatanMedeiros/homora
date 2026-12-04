import { LINK_COLORS, LINK_TYPE_NAME_MAX } from '@homora/shared';
import { Button } from '@homora/ui/button';
import { Field, FieldLabel } from '@homora/ui/field';
import { Input } from '@homora/ui/input';
import { ToggleGroup, ToggleGroupItem } from '@homora/ui/toggle-group';
import { LINK_COLOR_DOT } from '@/lib/service-links';
import { cn } from '@homora/ui/lib/utils';
import { t } from '@/i18n';

import { COLOR_KEY, TypeChip } from './type-chip';

import type { useLinkTypePicker } from './use-link-type-picker';

/** Creates or edits a link type: its name and color, and removing it. */
type Panel = ReturnType<typeof useLinkTypePicker>;

export function LinkTypeEditor({
  panel,
  editing,
}: {
  panel: Panel;
  /** The type being created or edited. */
  editing: NonNullable<Panel['editing']>;
}) {
  const { setEditing, error, busy, reset, save, remove, editingType } = panel;
  return (
    <>
      <div className="flex flex-col gap-3 p-3">
        <h4 className="text-sm font-semibold">
          {editing.fresh ? t('linkType.newTitle') : t('linkType.editTitle')}
        </h4>
        <Field>
          <FieldLabel htmlFor="link-type-name">{t('linkType.name')}</FieldLabel>
          <Input
            id="link-type-name"
            autoFocus
            maxLength={LINK_TYPE_NAME_MAX}
            value={editing.name}
            aria-invalid={error ? true : undefined}
            onChange={(event) => setEditing({ ...editing, name: event.target.value })}
            onKeyDown={(event) => {
              if (event.key !== 'Enter') return;
              event.preventDefault();
              void save();
            }}
          />
        </Field>
        <Field>
          <FieldLabel id="link-type-color">{t('linkType.color')}</FieldLabel>
          <ToggleGroup
            type="single"
            aria-labelledby="link-type-color"
            value={editing.color}
            onValueChange={(next) => {
              const color = LINK_COLORS.find((item) => item === next);
              if (color) setEditing({ ...editing, color });
            }}
            className="flex-wrap justify-start gap-1.5"
          >
            {LINK_COLORS.map((color) => (
              <ToggleGroupItem
                key={color}
                value={color}
                aria-label={t(COLOR_KEY[color])}
                title={t(COLOR_KEY[color])}
                className="size-8 rounded-full border-2 border-transparent p-0 data-[state=on]:border-foreground data-[state=on]:bg-transparent"
              >
                <span className={cn('size-5 rounded-full', LINK_COLOR_DOT[color])} />
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </Field>
        <p className="flex items-center gap-2 text-xs text-muted-foreground">
          {t('linkType.preview')}
          <TypeChip name={editing.name.trim() || '…'} color={editing.color} />
        </p>
        {editing.confirming && (
          <p className="rounded-md bg-warning/15 p-2 text-xs text-warning">
            {editingType && editingType.uses > 0
              ? t('linkType.usedBy', { count: editingType.uses })
              : t('linkType.unused')}
          </p>
        )}
        {error && (
          <p role="alert" className="text-xs text-destructive">
            {error}
          </p>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2">
          {editing.confirming ? (
            <>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                disabled={busy}
                onClick={() => void remove()}
              >
                {t('linkType.deleteConfirm')}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setEditing({ ...editing, confirming: false })}
              >
                {t('linkType.cancel')}
              </Button>
            </>
          ) : (
            <>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-destructive hover:text-destructive"
                onClick={() => setEditing({ ...editing, confirming: true })}
              >
                {t('linkType.delete')}
              </Button>
              <span className="flex gap-1.5">
                <Button type="button" variant="ghost" size="sm" onClick={reset}>
                  {t('linkType.back')}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={busy || !editing.name.trim()}
                  onClick={() => void save()}
                >
                  {t('linkType.done')}
                </Button>
              </span>
            </>
          )}
        </div>
      </div>
    </>
  );
}

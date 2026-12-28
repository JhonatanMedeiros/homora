import type { ComponentType } from 'react';
import type { WidgetSize } from '@homora/widgets';
import { Button } from '@homora/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@homora/ui/collapsible';
import { Field, FieldGroup, FieldLabel } from '@homora/ui/field';
import { Input } from '@homora/ui/input';
import { FormSelect, FormSelectOption } from '@/components/form-select';
import { ShownFieldsField } from '@/components/shown-fields-field';
import { hiddenFieldsOf, withHiddenFields } from '../hidden-fields';
import type { Connection } from '@/features/integrations/connections/index';
import type { PageRow } from '@/features/workspace/home-pages/index';
import { t } from '@/i18n/index';
import type { WidgetDraft } from './page-widget-dialog';

type Change = (draft: WidgetDraft) => void;

/** Normal or wide, for the widgets that come in both. */
export function WidgetSizeField({
  draft,
  sizes,
  onChange,
}: {
  draft: WidgetDraft;
  sizes: readonly string[];
  onChange: Change;
}) {
  return (
    <Field>
      <FieldLabel htmlFor="pw-size">{t('pageWidgets.size')}</FieldLabel>
      <FormSelect
        id="pw-size"
        value={draft.size}
        onChange={(event) => onChange({ ...draft, size: event.target.value as WidgetSize })}
      >
        {sizes.map((size) => (
          <FormSelectOption key={size} value={size}>
            {t(size === 'wide' ? 'pageWidgets.sizeWide' : 'pageWidgets.sizeNormal')}
          </FormSelectOption>
        ))}
      </FormSelect>
    </Field>
  );
}

/** Which of the compatible connections feeds the widget. */
export function WidgetConnectionField({
  draft,
  connections,
  onChange,
}: {
  draft: WidgetDraft;
  connections: Connection[];
  onChange: Change;
}) {
  return (
    <Field>
      <FieldLabel htmlFor="pw-connection">{t('pageWidgets.groupConnections')}</FieldLabel>
      <FormSelect
        id="pw-connection"
        value={String(draft.connectionId ?? '')}
        onChange={(event) =>
          onChange({
            ...draft,
            connectionId: event.target.value ? Number(event.target.value) : null,
          })
        }
      >
        <FormSelectOption value="">—</FormSelectOption>
        {connections.map((connection) => (
          <FormSelectOption key={connection.id} value={String(connection.id)}>
            {connection.name}
          </FormSelectOption>
        ))}
      </FormSelect>
    </Field>
  );
}

/** The name and the page, folded away until asked for. */
export function WidgetDetailsFields({
  draft,
  pages,
  onChange,
}: {
  draft: WidgetDraft;
  pages: PageRow[];
  onChange: Change;
}) {
  return (
    <Collapsible defaultOpen={draft.id !== null && draft.name !== ''}>
      <CollapsibleTrigger asChild>
        <Button type="button" variant="ghost" size="sm" className="-ml-2">
          {t('pageWidgets.details')}
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent className="pt-2">
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="pw-name">{t('pageWidgets.name')}</FieldLabel>
            <Input
              id="pw-name"
              maxLength={80}
              value={draft.name}
              onChange={(event) => onChange({ ...draft, name: event.target.value })}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="pw-page">{t('pageWidgets.page')}</FieldLabel>
            <FormSelect
              id="pw-page"
              value={String(draft.pageId)}
              onChange={(event) => onChange({ ...draft, pageId: Number(event.target.value) })}
            >
              {pages.map((page) => (
                <FormSelectOption key={page.id} value={String(page.id)}>
                  {page.name}
                </FormSelectOption>
              ))}
            </FormSelect>
          </Field>
        </FieldGroup>
      </CollapsibleContent>
    </Collapsible>
  );
}

type EditorProps = { config: unknown; onChange: (config: unknown) => void };

/** Every option of the widget being added or edited, in the order they are asked for. */
export function WidgetFields({
  draft,
  sizes,
  connections,
  Editor,
  pages,
  onChange,
}: {
  draft: WidgetDraft;
  sizes: readonly string[];
  /** The connections to choose from; null when the widget does not read from one. */
  connections: Connection[] | null;
  Editor: ComponentType<EditorProps> | undefined;
  pages: PageRow[];
  onChange: Change;
}) {
  return (
    <FieldGroup>
      {sizes.length > 1 && <WidgetSizeField draft={draft} sizes={sizes} onChange={onChange} />}
      {connections && (
        <WidgetConnectionField draft={draft} connections={connections} onChange={onChange} />
      )}
      {Editor && (
        <Editor
          config={draft.config}
          // Some editors rebuild their configuration, so what is hidden is put back.
          onChange={(config) =>
            onChange({ ...draft, config: withHiddenFields(config, hiddenFieldsOf(draft.config)) })
          }
        />
      )}
      <ShownFieldsField
        type={draft.type}
        hidden={hiddenFieldsOf(draft.config)}
        onChange={(hidden) =>
          onChange({ ...draft, config: withHiddenFields(draft.config, hidden) })
        }
      />
      <WidgetDetailsFields draft={draft} pages={pages} onChange={onChange} />
    </FieldGroup>
  );
}

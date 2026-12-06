import { Alert, AlertDescription } from '@homora/ui/alert';
import { Checkbox } from '@homora/ui/checkbox';
import { Field, FieldGroup, FieldLabel } from '@homora/ui/field';
import { FormSelect, FormSelectOption } from '@/components/form-select';
import { ResourceStateBadge } from './resource-state';
import type { CardRef } from './use-resource-inventory';
import { sameUrl } from '@homora/integrations/resources/client';
import { t } from '@/i18n';
import { problem, type Row } from './resource-discovery-model';
import { ResourceCreateFields } from './resource-create-fields';
import type { ResourceLink } from '@homora/integrations';

export function ResourceDiscoveryRow({
  row,
  connectionId,
  cards,
  links,
  groupNames,
  busy,
  onChange,
}: {
  row: Row;
  connectionId: number;
  cards: CardRef[];
  links: ResourceLink[];
  groupNames: string[];
  busy: boolean;
  onChange: (uuid: string, patch: Partial<Row>) => void;
}) {
  const uuid = row.resource.uuid;
  const duplicate = cards.find((card) => row.resource.urls.some((url) => sameUrl(url, card.url)));
  const linkedTo = links.find(
    (link) => link.integrationId === connectionId && link.resourceUuid === uuid,
  );
  const linkedCard = linkedTo && cards.find((card) => card.id === linkedTo.serviceId);
  const issue = problem(row);

  return (
    <li className="rounded-lg border bg-card p-3">
      <div className="flex flex-wrap items-center gap-2">
        <Checkbox
          id={`discover-include-${uuid}`}
          checked={row.include}
          disabled={busy || row.outcome?.ok}
          onCheckedChange={(checked) => onChange(uuid, { include: checked === true })}
        />
        <FieldLabel htmlFor={`discover-include-${uuid}`} className="font-medium">
          {row.resource.name}
        </FieldLabel>
        <span className="text-xs text-muted-foreground">
          {t(
            row.resource.type === 'application'
              ? 'resources.type.application'
              : 'resources.type.service',
          )}
        </span>
        <ResourceStateBadge state={row.resource.state} />
        {row.outcome?.ok && (
          <span role="status" className="text-xs font-medium text-success">
            {t('resources.rowSaved')}
          </span>
        )}
      </div>
      {linkedTo && (
        <Alert className="mt-2">
          <AlertDescription>
            {t('resources.alreadyLinked', {
              card: linkedCard?.name ?? String(linkedTo.serviceId),
            })}
          </AlertDescription>
        </Alert>
      )}
      {row.outcome && !row.outcome.ok && (
        <Alert variant="destructive" className="mt-2">
          <AlertDescription>{row.outcome.message}</AlertDescription>
        </Alert>
      )}
      {row.include && !row.outcome?.ok && (
        <FieldGroup className="mt-3 gap-3">
          {duplicate && (
            <Alert>
              <AlertDescription>
                {t('resources.duplicate', { card: duplicate.name })}
              </AlertDescription>
            </Alert>
          )}
          <Field>
            <FieldLabel htmlFor={`discover-mode-${uuid}`}>{t('resources.action')}</FieldLabel>
            <FormSelect
              id={`discover-mode-${uuid}`}
              value={row.mode}
              disabled={busy || row.createdId !== undefined}
              onChange={(event) => onChange(uuid, { mode: event.target.value as Row['mode'] })}
            >
              <FormSelectOption value="create">{t('resources.actionCreate')}</FormSelectOption>
              <FormSelectOption value="link">{t('resources.actionLink')}</FormSelectOption>
            </FormSelect>
          </Field>
          {row.mode === 'link' ? (
            <Field>
              <FieldLabel htmlFor={`discover-card-${uuid}`}>{t('resources.card')}</FieldLabel>
              <FormSelect
                id={`discover-card-${uuid}`}
                value={row.linkCard}
                disabled={busy}
                onChange={(event) => onChange(uuid, { linkCard: event.target.value })}
              >
                <FormSelectOption value="">{t('resources.chooseCard')}</FormSelectOption>
                {cards.map((card) => (
                  <FormSelectOption key={card.id} value={String(card.id)}>
                    {card.name}
                  </FormSelectOption>
                ))}
              </FormSelect>
            </Field>
          ) : (
            <ResourceCreateFields
              row={row}
              busy={busy}
              groupNames={groupNames}
              onChange={onChange}
            />
          )}
          {issue && (
            <p role="alert" className="text-xs text-destructive">
              {issue}
            </p>
          )}
        </FieldGroup>
      )}
    </li>
  );
}

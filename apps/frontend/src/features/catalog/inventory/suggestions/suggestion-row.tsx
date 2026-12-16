import { Badge } from '@homora/ui/badge';
import { Button } from '@homora/ui/button';
import { Link } from 'react-router';
import { inventorySuggestionRoutes, type Suggestion } from '@homora/contracts';
import { api } from '@/lib/api-client';
import { t } from '@/i18n/index';
import { assetPath } from '../paths';
import { CreateFromSuggestion, LinkSuggestion, UpdateFromSuggestion } from './suggestion-actions';
import { useInventoryAction } from '../use-inventory';
import { TOUCH_LINK } from '../link-class';

type Props = { connectionId: number; item: Suggestion; onSkip: () => void };

function Actions({ connectionId, item, onSkip }: Props) {
  const dismiss = useInventoryAction((dismissed: boolean) =>
    api.request(inventorySuggestionRoutes.dismiss, {
      body: { connectionId, externalId: item.externalId, dismissed },
    }),
  );
  const button = (label: string, named: string, onClick: () => void) => (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      disabled={dismiss.isPending}
      aria-label={named}
      onClick={onClick}
    >
      {label}
    </Button>
  );
  const name = { name: item.label };
  if (item.status === 'linked')
    return item.fields.length > 0 ? (
      <UpdateFromSuggestion connectionId={connectionId} item={item} />
    ) : null;
  if (item.status === 'dismissed')
    return button(
      t('inventory.suggestions.unreject'),
      t('inventory.suggestions.unrejectNamed', name),
      () => dismiss.mutate(false),
    );
  return (
    <>
      <CreateFromSuggestion connectionId={connectionId} item={item} />
      <LinkSuggestion connectionId={connectionId} item={item} />
      {button(t('inventory.suggestions.skip'), t('inventory.suggestions.skipNamed', name), onSkip)}
      {button(t('inventory.suggestions.reject'), t('inventory.suggestions.rejectNamed', name), () =>
        dismiss.mutate(true),
      )}
    </>
  );
}

export function SuggestionRow(props: Props) {
  const { item } = props;
  return (
    <li className="flex flex-col gap-2 py-3">
      <span className="flex flex-wrap items-center gap-x-2">
        <span className="font-medium break-words">{item.label}</span>
        <Badge variant="outline">{t(`inventory.suggestions.nature.${item.nature}`)}</Badge>
        <span className="text-sm text-muted-foreground">{item.state}</span>
        {item.status === 'dismissed' ? (
          <Badge variant="secondary">{t('inventory.suggestions.rejected')}</Badge>
        ) : null}
      </span>
      <span className="text-sm text-muted-foreground">
        {item.fields
          .filter((field) => field.field === 'memory')
          .map((field) => t('inventory.suggestions.memory', { value: field.proposed }))
          .join('')}
      </span>
      {item.nature === 'guest' ? (
        <span className="text-sm">{t('inventory.suggestions.guestWarning')}</span>
      ) : null}
      {item.asset ? (
        <span className="text-sm">
          {t('inventory.suggestions.linkedTo')}{' '}
          <Link
            className={`underline underline-offset-4 ${TOUCH_LINK}`}
            to={assetPath(item.asset.uid)}
          >
            {item.asset.name}
          </Link>
        </span>
      ) : null}
      {item.matches.length > 0 ? (
        <span className="text-sm">
          {t('inventory.suggestions.sameName', {
            names: item.matches.map((match) => match.name).join(', '),
          })}
        </span>
      ) : null}
      {item.ambiguous ? (
        <span className="text-sm">{t('inventory.suggestions.ambiguous')}</span>
      ) : null}
      <span className="flex flex-wrap gap-2">
        <Actions {...props} />
      </span>
    </li>
  );
}

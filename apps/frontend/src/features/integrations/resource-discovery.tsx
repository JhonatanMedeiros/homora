import type { IntegrationResource, ResourceLink } from '@homora/integrations';
import { Button } from '@homora/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@homora/ui/dialog';
import { Spinner } from '@homora/ui/spinner';
import { t } from '@/i18n';
import { ResourceDiscoveryRow } from './resource-discovery-row';
import type { CardRef, GroupRef } from './use-resource-inventory';
import { useResourceDiscovery } from './use-resource-discovery';

type Props = {
  connectionId: number;
  integrationType: string;
  resources: IntegrationResource[];
  cards: CardRef[];
  groups: GroupRef[];
  links: ResourceLink[];
  onClose: () => void;
  /** Called after at least one card or link was saved. */
  onDone: () => void;
};

/**
 * Review before creating cards from integration resources. Nothing is created until the user confirms;
 * each row is saved on its own, so a failure is reported on that row instead of hiding it. Cards
 * never enable private-address monitoring unless the user ticks it for that card.
 */
export function ResourceDiscovery({
  connectionId,
  integrationType,
  resources,
  cards,
  groups,
  links,
  onClose,
  onDone,
}: Props) {
  const { rows, change, busy, saved, included, blocked, groupNames, confirm } =
    useResourceDiscovery({
      connectionId,
      integrationType,
      resources,
      cards,
      groups,
      links,
      onDone,
    });
  const failures = rows.filter((row) => row.outcome && !row.outcome.ok).length;
  const successes = rows.filter((row) => row.outcome?.ok).length;
  const pending = included.length;

  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent className="flex max-h-[90vh] flex-col sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t('resources.discoveryTitle')}</DialogTitle>
          <DialogDescription>{t('resources.discoveryBody')}</DialogDescription>
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-y-auto pr-3">
          <ul className="flex flex-col gap-3">
            {rows.map((row) => (
              <ResourceDiscoveryRow
                key={row.resource.uuid}
                row={row}
                connectionId={connectionId}
                cards={cards}
                links={links}
                groupNames={groupNames}
                busy={busy}
                onChange={change}
              />
            ))}
          </ul>
        </div>
        {(successes > 0 || failures > 0) && (
          <p role="status" className="text-sm">
            {t('resources.summary', { saved: successes, failed: failures })}
          </p>
        )}
        <DialogFooter>
          <Button type="button" variant="ghost" disabled={busy} onClick={onClose}>
            {saved ? t('resources.close') : t('common.cancel')}
          </Button>
          <Button
            type="button"
            disabled={busy || blocked || pending === 0}
            onClick={() => void confirm()}
          >
            {busy && <Spinner data-icon="inline-start" />}
            {t('resources.confirm', { count: pending })}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

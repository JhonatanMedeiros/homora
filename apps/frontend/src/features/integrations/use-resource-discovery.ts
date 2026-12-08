import { toast } from 'sonner';
import { useMemo, useState } from 'react';
import { integrationDefinition } from '@homora/integrations';
import type { IntegrationResource, ResourceLink } from '@homora/integrations';
import { sameUrl } from '@homora/integrations/resources/client';
import { t } from '@/i18n';
import { createCard, putLink } from './resource-api';
import {
  addressOf,
  groupOf,
  MANUAL,
  NEW_GROUP,
  problem,
  type Row,
} from './resource-discovery-model';
import type { CardRef, GroupRef } from './use-resource-inventory';

/** The rows to review, what the person changed in them, and saving them one at a time. */
export function useResourceDiscovery({
  connectionId,
  integrationType,
  resources,
  cards,
  groups,
  links,
  onDone,
}: {
  connectionId: number;
  integrationType: string;
  resources: IntegrationResource[];
  cards: CardRef[];
  groups: GroupRef[];
  links: ResourceLink[];
  /** Called after at least one card or link was saved. */
  onDone: () => void;
}) {
  const definition = integrationDefinition(integrationType);
  const defaultGroup = (definition?.label ?? 'Services').slice(0, 40);
  const defaultIcon = definition?.brandIcon ? `brand:${definition.brandIcon}` : '';
  const [rows, setRows] = useState<Row[]>(() =>
    resources.map((resource) => {
      const linked = links.find(
        (link) => link.integrationId === connectionId && link.resourceUuid === resource.uuid,
      );
      const duplicate = cards.find((card) => resource.urls.some((url) => sameUrl(url, card.url)));
      const hasDefault = groups.some((item) => item.name === defaultGroup);
      return {
        resource,
        include: !linked,
        mode: duplicate && !linked ? 'link' : 'create',
        linkCard: duplicate ? String(duplicate.id) : '',
        name: resource.name.slice(0, 80),
        urlChoice: resource.urls[0] ?? MANUAL,
        manualUrl: '',
        group: hasDefault ? defaultGroup : NEW_GROUP,
        newGroup: hasDefault ? '' : defaultGroup,
        description: (resource.description ?? '').slice(0, 140),
        icon: defaultIcon,
        allowPrivate: false,
      } satisfies Row;
    }),
  );
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const change = (uuid: string, patch: Partial<Row>) =>
    setRows((current) =>
      current.map((row) =>
        row.resource.uuid === uuid ? { ...row, ...patch, outcome: undefined } : row,
      ),
    );
  const included = rows.filter((row) => row.include && !row.outcome?.ok);
  const blocked = included.some((row) => problem(row) !== null);
  const groupNames = useMemo(() => groups.map((group) => group.name), [groups]);

  async function confirm() {
    setBusy(true);
    let any = false;
    let failed = false;
    for (const row of rows) {
      if (!row.include || row.outcome?.ok) continue;
      const uuid = row.resource.uuid;
      try {
        let serviceId: number;
        let url: string | null = addressOf(row) || row.resource.urls[0] || null;
        if (row.mode === 'link') {
          serviceId = Number(row.linkCard);
          // The address the card already uses, when the integration reports it; else the first one.
          const card = cards.find((item) => item.id === serviceId);
          url =
            row.resource.urls.find((item) => sameUrl(item, card?.url)) ??
            row.resource.urls[0] ??
            null;
        } else {
          serviceId =
            row.createdId ??
            // oxlint-disable-next-line eslint/no-await-in-loop -- one row at a time, each with its own outcome
            (await createCard({
              name: row.name.trim(),
              url: addressOf(row),
              category: groupOf(row),
              ...(row.description.trim() ? { description: row.description.trim() } : {}),
              ...(row.icon ? { icon: row.icon } : {}),
              allowPrivate: row.allowPrivate,
            }));
          if (row.createdId === undefined)
            setRows((cur) =>
              cur.map((r) => (r.resource.uuid === uuid ? { ...r, createdId: serviceId } : r)),
            );
          any = true;
        }
        try {
          // oxlint-disable-next-line eslint/no-await-in-loop -- the link needs the card created just above
          await putLink(serviceId, {
            integrationId: connectionId,
            resourceUuid: uuid,
            resourceType: row.resource.type,
            name: row.resource.name,
            url,
          });
          any = true;
          setRows((cur) =>
            cur.map((r) => (r.resource.uuid === uuid ? { ...r, outcome: { ok: true } } : r)),
          );
        } catch (failure) {
          failed = true;
          const message = failure instanceof Error ? failure.message : t('resources.actionFailed');
          setRows((cur) =>
            cur.map((r) =>
              r.resource.uuid === uuid
                ? {
                    ...r,
                    outcome: {
                      ok: false,
                      message:
                        row.mode === 'create'
                          ? t('resources.createdNotLinked', { message })
                          : message,
                    },
                  }
                : r,
            ),
          );
        }
      } catch (failure) {
        failed = true;
        const message = failure instanceof Error ? failure.message : t('resources.actionFailed');
        setRows((cur) =>
          cur.map((r) =>
            r.resource.uuid === uuid ? { ...r, outcome: { ok: false, message } } : r,
          ),
        );
      }
    }
    setBusy(false);
    if (failed) toast.warning(t('resources.partialResult'));
    else if (any) toast.success(t('resources.changeSaved'));
    if (any) {
      setSaved(true);
      onDone();
    }
  }

  return { rows, change, busy, saved, included, blocked, groupNames, confirm };
}

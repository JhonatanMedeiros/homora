import { categoryName, lifecycleName } from '@/features/catalog/inventory/labels';
import { t, type MessageKey } from '@/i18n';
import type { AssetLifecycle } from '@homora/shared';
import type { Diff } from './identities/index';

type Category = { name: string; key: string | null } | null;
type Fields = {
  name?: string;
  categoryUid?: string;
  manufacturer?: string;
  model?: string;
  lifecycle?: AssetLifecycle;
};
type Proposed = { op?: string; record?: Fields; primary?: boolean };
type Current = {
  record?: (Omit<Fields, 'categoryUid'> & { category: Category }) | null;
  proposedCategory?: Category;
  monitorName?: string | null;
};

const LABELS: [keyof Fields, MessageKey][] = [
  ['name', 'inventory.name'],
  ['categoryUid', 'field.category'],
  ['manufacturer', 'inventory.manufacturer'],
  ['model', 'inventory.model'],
  ['lifecycle', 'inventory.lifecycle'],
];

const category = (value: Category | undefined) =>
  value ? categoryName(value as Parameters<typeof categoryName>[0]) : t('proposal.empty');

/** Each proposed field as it reads now and as it would read, in the interface's words. */
function rows(proposed: Fields, current: Current) {
  return LABELS.filter(([field]) => proposed[field] !== undefined).map(([field, label]) => {
    if (field === 'categoryUid')
      return {
        label,
        before: category(current.record?.category),
        after: category(current.proposedCategory),
      };
    const show = (value: string | undefined) =>
      field === 'lifecycle' && value
        ? lifecycleName(value as AssetLifecycle)
        : value || t('proposal.empty');
    return { label, before: show(current.record?.[field]), after: show(proposed[field]) };
  });
}

/** A record an agent wants to create, change or link to a monitor. */
export function InventoryProposalReview({ diff }: { diff: Diff }) {
  const proposed = (diff.change?.change ?? {}) as Proposed;
  const current = (diff.before ?? {}) as Current;
  const name = current.record?.name ?? '';
  const updates = proposed.op === 'update';
  return (
    <div className="flex flex-col gap-3">
      <p className="break-words">
        {proposed.op === 'create' && t('proposal.inventory.create')}
        {updates && t('proposal.inventory.update', { name })}
        {proposed.op === 'link-monitor' &&
          t('proposal.inventory.link', { name, monitor: current.monitorName ?? '' })}
      </p>
      {proposed.primary && <p className="break-words">{t('proposal.inventory.primary')}</p>}
      <p className="rounded-md border p-3">{t('proposal.inventory.note')}</p>
      {proposed.record && (
        <dl className="flex flex-col gap-2">
          {rows(proposed.record, current).map((row) => (
            <div key={row.label} className="flex flex-col gap-1">
              <dt className="text-sm font-semibold">{t(row.label)}</dt>
              {updates && (
                <dd className="break-words">
                  {t('proposal.before')}: {row.before}
                </dd>
              )}
              <dd className="break-words">
                {t('proposal.inventory.proposed')}: {row.after}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}

import { Button } from '@homora/ui/button';
import { EmptyNote } from '@/components/empty-note';
import { t } from '@/i18n/index';
import { LabelPicker } from './label-picker';
import { LabelSheet } from './label-sheet';
import { Section } from '../section';

/** Choosing the records, seeing their labels and printing them. */
export function LabelSelection({
  items,
  chosen,
  onChange,
  origin,
}: {
  items: readonly { uid: string; name: string }[];
  chosen: ReadonlySet<string>;
  onChange: (chosen: ReadonlySet<string>) => void;
  origin: string;
}) {
  const picked = items.filter((item) => chosen.has(item.uid));
  return (
    <>
      <Section
        title={t('inventory.labels.choose')}
        actions={
          <Button
            type="button"
            size="sm"
            disabled={picked.length === 0}
            onClick={() => window.print()}
          >
            {t('inventory.labels.print', { count: picked.length })}
          </Button>
        }
      >
        <LabelPicker items={items} chosen={chosen} onChange={onChange} />
        {picked.length === 0 ? <EmptyNote>{t('inventory.labels.empty')}</EmptyNote> : null}
      </Section>
      {picked.length > 0 ? <LabelSheet items={picked} origin={origin} /> : null}
    </>
  );
}

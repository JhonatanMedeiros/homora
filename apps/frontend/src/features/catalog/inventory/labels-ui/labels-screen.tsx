import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { PageHeader } from '@/components/page-header';
import { t } from '@/i18n/index';
import { BackLink } from '../back-link';
import { LabelDestination } from './label-destination';
import { LabelSelection } from './label-selection';
import { inventoryPath } from '../paths';
import { useChoices } from '../use-choices';

export function LabelsScreen() {
  const items = useChoices();
  const [search] = useSearchParams();
  const [chosen, setChosen] = useState<ReadonlySet<string>>(() => new Set(search.getAll('asset')));
  const { origin, host } = window.location;
  return (
    <>
      <BackLink to={inventoryPath} />
      <PageHeader title={t('inventory.labels.title')} description={t('inventory.labels.hint')} />
      <LabelDestination origin={origin} host={host} />
      <LabelSelection items={items} chosen={chosen} onChange={setChosen} origin={origin} />
    </>
  );
}

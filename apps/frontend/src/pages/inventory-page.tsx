import { useNavigate, useParams } from 'react-router';
import { InventoryScreen, type InventoryViewName } from '@/features/catalog/inventory/screen';
import { t } from '@/i18n';

export function InventoryPage({ view }: { view: InventoryViewName }) {
  const navigate = useNavigate();
  const params = useParams();
  return (
    <section aria-label={t('inventory.title')} className="flex flex-col gap-6">
      <InventoryScreen view={view} params={params} navigate={navigate} />
    </section>
  );
}

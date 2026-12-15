import { Button } from '@homora/ui/button';
import { t } from '@/i18n';

export function Pager({
  page,
  pageSize,
  total,
  onPage,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPage: (page: number) => void;
}) {
  if (total <= pageSize) return null;
  return (
    <nav aria-label={t('inventory.pages')} className="flex items-center justify-between gap-2">
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={page <= 1}
        onClick={() => onPage(page - 1)}
      >
        {t('inventory.previous')}
      </Button>
      <span className="text-sm text-muted-foreground">
        {t('inventory.pageOf', { page, pages: Math.ceil(total / pageSize) })}
      </span>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={page * pageSize >= total}
        onClick={() => onPage(page + 1)}
      >
        {t('inventory.next')}
      </Button>
    </nav>
  );
}

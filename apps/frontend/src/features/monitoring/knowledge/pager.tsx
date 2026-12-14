import { Button } from '@homora/ui/button';
import { t } from '@/i18n';

export function Pager({
  paged,
  more,
  onNext,
  onPrevious,
}: {
  paged: boolean;
  more: boolean;
  onNext: () => void;
  onPrevious: () => void;
}) {
  if (!paged && !more) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {paged && (
        <Button type="button" variant="outline" onClick={onPrevious}>
          {t('knowledge.back')}
        </Button>
      )}
      {more && (
        <Button type="button" variant="outline" onClick={onNext}>
          {t('knowledge.more')}
        </Button>
      )}
    </div>
  );
}

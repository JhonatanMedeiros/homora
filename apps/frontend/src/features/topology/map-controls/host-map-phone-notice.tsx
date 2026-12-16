import { Alert, AlertDescription } from '@homora/ui/alert';
import { Button } from '@homora/ui/button';
import { t } from '@/i18n/index';

/** On a phone the map is hard to use: offers the list, or the map anyway. */
export function HostMapPhoneNotice({
  onListView,
  onOpenAnyway,
}: {
  onListView: () => void;
  onOpenAnyway: () => void;
}) {
  return (
    <Alert>
      <AlertDescription className="flex flex-col gap-3">
        <p>{t('map.phoneNotice')}</p>
        <div className="flex flex-wrap gap-2">
          <Button type="button" className="pointer-coarse:h-11" onClick={onListView}>
            {t('map.useList')}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="pointer-coarse:h-11"
            onClick={() => onOpenAnyway()}
          >
            {t('map.openAnyway')}
          </Button>
        </div>
      </AlertDescription>
    </Alert>
  );
}

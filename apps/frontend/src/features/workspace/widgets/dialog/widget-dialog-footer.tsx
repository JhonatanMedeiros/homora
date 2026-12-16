import { ArrowLeft } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { t } from '@/i18n/index';

/** Back to the gallery when adding, and the buttons that cancel or save. */
export function WidgetDialogFooter({
  adding,
  canSubmit,
  onBack,
  onClose,
}: {
  adding: boolean;
  canSubmit: boolean;
  onBack: () => void;
  onClose: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      {adding ? (
        <Button type="button" variant="ghost" onClick={onBack}>
          <ArrowLeft />
          {t('pageWidgets.back')}
        </Button>
      ) : (
        <span />
      )}
      <div className="flex gap-2">
        <Button type="button" variant="outline" onClick={onClose}>
          {t('pages.cancel')}
        </Button>
        <Button type="submit" disabled={!canSubmit}>
          {adding ? t('pageWidgets.add') : t('widgets.save')}
        </Button>
      </div>
    </div>
  );
}

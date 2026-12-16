import { Button } from '@homora/ui/button';
import { t } from '@/i18n/index';
import { downloadTemplate } from './import-file';

export function TemplateButton() {
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={() => downloadTemplate(t('inventory.category.nas'))}
    >
      {t('inventory.import.template')}
    </Button>
  );
}

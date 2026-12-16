import { toast } from 'sonner';
import type { Service } from '@homora/shared';
import { t } from '@/i18n/index';

export function copyPaletteServiceUrl(service: Service) {
  void navigator.clipboard
    ?.writeText(service.url)
    .then(() => toast.success(t('palette.urlCopied', { name: service.name })))
    .catch(() => {});
}

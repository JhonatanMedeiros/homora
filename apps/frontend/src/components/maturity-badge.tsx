import { Badge } from '@homora/ui/badge';
import { t } from '@/i18n/index';

export type Maturity = 'beta' | 'experimental';

export function MaturityBadge({ maturity }: { maturity: Maturity }) {
  return (
    <Badge variant={maturity === 'beta' ? 'info' : 'warning'}>
      {t(`common.maturity.${maturity}`)}
    </Badge>
  );
}

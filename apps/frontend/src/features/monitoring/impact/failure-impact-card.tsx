import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@homora/ui/card';
import { t } from '@/i18n';
import { FailureImpact } from './failure-impact';

export function FailureImpactCard() {
  return (
    <Card>
      <CardHeader>
        <CardTitle role="heading" aria-level={2}>
          {t('impact.title')}
        </CardTitle>
        <CardDescription>{t('impact.hint')}</CardDescription>
      </CardHeader>
      <CardContent>
        <FailureImpact />
      </CardContent>
    </Card>
  );
}

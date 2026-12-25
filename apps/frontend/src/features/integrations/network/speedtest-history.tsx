/** The tests each speed-test connection keeps, or how to get some. */
import { Link } from 'react-router';
import { Button } from '@homora/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@homora/ui/card';
import { SectionSkeleton } from '@/components/skeletons';
import { t } from '@/i18n';
import { useCapableConnections } from './capable-connections';
import { SpeedtestConnection } from './speedtest-connection';

export function SpeedtestHistorySection() {
  const { connections, isError } = useCapableConnections('speedtest-results');
  if (!connections)
    return isError ? (
      <p role="alert" className="text-sm">
        {t('network.connectionsFailed')}
      </p>
    ) : (
      <SectionSkeleton label={t('common.loading')} />
    );
  if (connections.length === 0)
    return (
      <Card>
        <CardHeader>
          <CardTitle role="heading" aria-level={2}>
            {t('speedhistory.title')}
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col items-start gap-2">
          <p className="text-sm text-muted-foreground">{t('network.speed.empty')}</p>
          <Button asChild variant="outline" className="pointer-coarse:h-11">
            <Link to="/manage/integrations">{t('network.addConnection')}</Link>
          </Button>
        </CardContent>
      </Card>
    );
  return (
    <>
      {isError ? (
        <p role="alert" className="text-sm">
          {t('network.connectionsFailed')}
        </p>
      ) : null}
      {connections.map((connection) => (
        <SpeedtestConnection key={connection.id} connection={connection} />
      ))}
    </>
  );
}

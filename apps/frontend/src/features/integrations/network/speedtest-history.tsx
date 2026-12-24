/** The tests each speed-test connection keeps. */
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@homora/ui/card';
import { t } from '@/i18n';
import { useCapableConnections } from './capable-connections';
import { SpeedtestConnection } from './speedtest-connection';

/** Renders nothing without a source: the card of the latest test already says how to add one. */
export function SpeedtestHistorySection() {
  const { connections } = useCapableConnections('speedtest-results');
  if (!connections || connections.length === 0) return null;
  return (
    <Card>
      <CardHeader>
        <CardTitle role="heading" aria-level={2}>
          {t('speedhistory.title')}
        </CardTitle>
        <CardDescription>{t('speedhistory.hint')}</CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="m-0 flex list-none flex-col gap-4 p-0">
          {connections.map((connection) => (
            <SpeedtestConnection key={connection.id} connection={connection} />
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

/** What the Internet filter counts, and how to give it something to count. */
import { Link } from 'react-router';
import { Button } from '@homora/ui/button';
import { useInternetStatus } from '@/features/monitoring/network/index';
import { t } from '@/i18n';

export function InternetNote() {
  const { status } = useInternetStatus();
  if (status?.state !== 'none')
    return <p className="text-sm text-muted-foreground">{t('netevents.internetOnly')}</p>;
  return (
    <div className="flex flex-col items-start gap-2 text-sm">
      <p>{t('network.internet.noReference')}</p>
      <Button asChild variant="outline" className="pointer-coarse:h-11">
        <Link to="/manage/probes">{t('impact.openProbes')}</Link>
      </Button>
    </div>
  );
}

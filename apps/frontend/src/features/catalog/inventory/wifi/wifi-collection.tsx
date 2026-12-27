/** Which sources are allowed to report clients, and where that is changed. */
import { Link } from 'react-router';
import type { WifiSource } from '@homora/contracts';
import { Button } from '@homora/ui/button';
import { t } from '@/i18n';
import { Consent } from '../devices/index';
import { Section } from '../section';

export function WifiCollection({ sources }: { sources: readonly WifiSource[] }) {
  return (
    <Section
      title={t('netwifi.collection')}
      actions={
        <Button asChild variant="ghost" className="pointer-coarse:h-11">
          <Link to="/network/devices">{t('netwifi.manage')}</Link>
        </Button>
      }
    >
      {sources.some((source) => source.individual) ? null : (
        <p className="text-sm text-muted-foreground">{t('netwifi.off')}</p>
      )}
      <ul className="m-0 flex list-none flex-col divide-y p-0">
        {sources.map((source) => (
          <li
            key={source.connectionId}
            className="flex min-w-0 flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0"
          >
            <div className="min-w-0">
              <h3 className="font-medium break-words">{source.name}</h3>
              <p className="text-sm text-muted-foreground">
                {t(source.individual ? 'netwifi.collectionOn' : 'netwifi.collectionOff')}
              </p>
            </div>
            <Consent source={source} />
          </li>
        ))}
      </ul>
    </Section>
  );
}

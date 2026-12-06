import { ExternalLink } from 'lucide-react';
import { Badge } from '@homora/ui/badge';
import { releaseUrl } from '@/hooks/use-build-version';
import { getLocale, t } from '@/i18n';
import { Notes } from './release-notes';
import { compareVersions, type Release } from './release-feed';

/** One release: its tag with a link to GitHub, when it was published and what changed. */
export function ReleaseEntryCard({
  release: current,
  currentTag,
  demo,
}: {
  release: Release;
  currentTag: string | null;
  demo: boolean;
}) {
  return (
    <div className="min-h-0 overflow-y-auto rounded-md border p-4">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {demo ? (
          <span className="font-semibold">{current.tag}</span>
        ) : (
          <a
            className="inline-flex items-center gap-1 font-semibold underline-offset-4 hover:underline"
            href={releaseUrl(current.tag)}
            target="_blank"
            rel="noopener noreferrer"
          >
            {current.tag}
            <ExternalLink className="size-3" />
            <span className="sr-only"> {t('releases.github')}</span>
          </a>
        )}
        {!demo && currentTag && compareVersions(current.tag, currentTag) === 0 && (
          <Badge variant="secondary">{t('releases.current')}</Badge>
        )}
        <time className="text-xs text-muted-foreground" dateTime={current.date}>
          {t('releases.updated', {
            date: new Intl.DateTimeFormat(getLocale(), { dateStyle: 'medium' }).format(
              new Date(current.date),
            ),
          })}
        </time>
      </div>
      <Notes text={current.body} />
      {current.truncated && (
        <p className="mt-4 text-xs text-muted-foreground">{t('releases.truncated')}</p>
      )}
    </div>
  );
}

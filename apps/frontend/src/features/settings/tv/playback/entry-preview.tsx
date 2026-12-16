import { skippedReason } from '@/features/workspace/tv/slides/index';
import { TvScreen } from '@/features/workspace/tv/screens/tv-screen';
import type { TvEntry } from '@/features/workspace/tv/profiles/index';
import type { TvPresentation } from '@/features/workspace/tv/use-tv-view';
import { t } from '@/i18n/index';

/**
 * A small picture of one screen, drawn from the same filtered figures as the presentation, so it
 * shows nothing the presentation would not.
 */
export function EntryPreview({
  entry,
  presentation,
}: {
  entry: TvEntry;
  presentation: TvPresentation;
}) {
  const skipped = presentation.skipped.find((item) => item.entry.id === entry.id);
  const page =
    entry.kind === 'page'
      ? presentation.view.pages.find((item) => item.id === entry.page.id)
      : undefined;
  const target = entry.kind === 'screen' ? { screen: entry.screen } : page && { page };
  if (skipped || !target)
    return (
      <p className="rounded-lg border p-3 text-sm text-muted-foreground">
        {skipped ? skippedReason(skipped) : t('tvSetup.editor.noPreview')}
      </p>
    );
  return (
    <figure aria-label={t('tvSetup.editor.previewTitle')} className="flex flex-col gap-1">
      <div inert className="h-56 overflow-hidden rounded-lg border bg-background p-2">
        <div className="columns-2 [zoom:0.5]">
          <TvScreen {...presentation} target={target} />
        </div>
      </div>
      <figcaption className="text-sm text-muted-foreground">
        {t('tvSetup.editor.previewTitle')}
      </figcaption>
    </figure>
  );
}

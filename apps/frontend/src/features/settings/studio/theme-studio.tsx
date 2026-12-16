import { useEffect, useState, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@homora/ui/dialog';
import { Spinner } from '@homora/ui/spinner';
import { t } from '@/i18n';
import { ConflictNotice, DiscardDialog } from './studio-dialogs';
import { StudioSections } from './studio-sections';
import { useStudio } from './use-studio';

type Props = {
  /** The preview of a dashboard page; `null` means the one on screen. */
  renderPage: (pageId: number | null) => ReactNode;
  onClose: () => void;
};

/** The wide appearance editor. */
export function ThemeStudio({ renderPage, onClose }: Props) {
  const studio = useStudio();
  /** What to do once the person agrees to leave the draft behind. */
  const [leaving, setLeaving] = useState<(() => void) | null>(null);
  const guard = (action: () => void) => (studio.dirty ? setLeaving(() => action) : action());
  const close = () => guard(onClose);

  // Closing or reloading the tab would lose the draft as well.
  useEffect(() => {
    if (!studio.dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [studio.dirty]);

  return (
    <Dialog open onOpenChange={(open) => !open && close()}>
      <DialogContent
        showCloseButton={false}
        className="flex h-dvh w-screen max-w-none flex-col gap-0 rounded-none border-0 p-0 sm:max-w-none"
      >
        <div className="flex items-start gap-3 border-b p-4">
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <DialogTitle>{t('studio.title')}</DialogTitle>
            <DialogDescription>{t('studio.description')}</DialogDescription>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="pointer-coarse:size-11"
            aria-label={t('studio.close')}
            onClick={close}
          >
            <X />
          </Button>
        </div>
        {studio.conflict && <ConflictNotice studio={studio} />}
        {studio.error && (
          <p role="alert" className="border-b p-3 text-sm text-destructive">
            {studio.error}
          </p>
        )}
        {studio.loaded ? (
          <StudioSections studio={studio} renderPage={renderPage} guard={guard} />
        ) : (
          <p role="status" className="flex items-center gap-2 p-4 text-sm">
            {!studio.loadFailed && <Spinner />}
            {t(studio.loadFailed ? 'studio.loadFailed' : 'studio.loading')}
          </p>
        )}
      </DialogContent>
      <DiscardDialog
        open={leaving !== null}
        onOpenChange={(open) => !open && setLeaving(null)}
        onDiscard={() => leaving?.()}
      />
    </Dialog>
  );
}

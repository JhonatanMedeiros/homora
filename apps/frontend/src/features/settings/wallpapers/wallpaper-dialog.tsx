import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@homora/ui/dialog';
import { Spinner } from '@homora/ui/spinner';
import { t } from '@/i18n';
import { DiscardDialog } from '../studio/studio-dialogs';
import { useAppearance } from '../appearance/index';
import { useWallpaperEditor } from './use-wallpaper-editor';
import { WallpaperEditor } from './wallpaper-editor';

export function WallpaperDialog({ onClose }: { onClose: () => void }) {
  const editor = useWallpaperEditor();
  const { appearance, personalization } = useAppearance();
  const [leaving, setLeaving] = useState(false);
  const close = () => (editor.dirty ? setLeaving(true) : onClose());

  // Closing or reloading the tab would lose the changes as well.
  useEffect(() => {
    if (!editor.dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [editor.dirty]);

  return (
    <Dialog open onOpenChange={(open) => !open && close()}>
      <DialogContent
        showCloseButton={false}
        className="flex h-dvh w-screen max-w-none flex-col gap-0 rounded-none border-0 p-0 sm:max-w-none"
      >
        <div className="flex items-start gap-3 border-b p-4">
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <DialogTitle>{t('wallpapers.title')}</DialogTitle>
            <DialogDescription>{t('wallpapers.description')}</DialogDescription>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="pointer-coarse:size-11"
            aria-label={t('wallpapers.close')}
            onClick={close}
          >
            <X />
          </Button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          <div className="mx-auto w-full max-w-5xl">
            {editor.loaded ? (
              <WallpaperEditor
                editor={editor}
                loaded={editor.loaded}
                saved={appearance}
                personalization={personalization}
              />
            ) : (
              !editor.error && (
                <p role="status" className="flex items-center gap-2 text-sm">
                  <Spinner />
                  {t('wallpapers.loading')}
                </p>
              )
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2 border-t p-4">
          {editor.error && (
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
              <p role="alert" className="text-sm text-destructive">
                {editor.error}
              </p>
              <Button
                type="button"
                variant="outline"
                className="pointer-coarse:h-11"
                onClick={() => void editor.load()}
              >
                {t('wallpapers.reload')}
              </Button>
            </div>
          )}
          <Button type="button" variant="outline" className="pointer-coarse:h-11" onClick={close}>
            {t('wallpapers.cancel')}
          </Button>
          <Button
            type="button"
            className="pointer-coarse:h-11"
            disabled={!editor.dirty || !editor.valid || editor.busy !== null}
            onClick={() => void editor.save()}
          >
            {editor.busy === 'save' && <Spinner data-icon="inline-start" />}
            {t('wallpapers.save')}
          </Button>
        </div>
      </DialogContent>
      <DiscardDialog open={leaving} onOpenChange={setLeaving} onDiscard={onClose} />
    </Dialog>
  );
}

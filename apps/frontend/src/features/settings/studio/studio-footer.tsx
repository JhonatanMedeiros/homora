import { Redo2, Undo2 } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { Spinner } from '@homora/ui/spinner';
import { t, type MessageKey } from '@/i18n';
import type { Studio } from './use-studio';

function status(studio: Studio): MessageKey {
  if (studio.problems.length > 0) return 'studio.blocked';
  if (studio.dirty) return 'studio.unsaved';
  return studio.savedOnce ? 'studio.saved' : 'studio.unchanged';
}

/** Undo, redo, reset and the explicit save, with the state of the draft in words. */
export function StudioFooter({ studio }: { studio: Studio }) {
  return (
    <div className="flex flex-wrap items-center gap-2 border-t p-3">
      <Button
        type="button"
        variant="outline"
        size="icon"
        className="pointer-coarse:size-11"
        aria-label={t('studio.undo')}
        disabled={!studio.canUndo}
        onClick={studio.undo}
      >
        <Undo2 />
      </Button>
      <Button
        type="button"
        variant="outline"
        size="icon"
        className="pointer-coarse:size-11"
        aria-label={t('studio.redo')}
        disabled={!studio.canRedo}
        onClick={studio.redo}
      >
        <Redo2 />
      </Button>
      <Button type="button" variant="ghost" className="pointer-coarse:h-11" onClick={studio.reset}>
        {t('studio.reset')}
      </Button>
      <p
        role="status"
        // A line of its own on a phone, so the sentence is not squeezed between the buttons.
        className="min-w-0 basis-full text-sm text-muted-foreground max-sm:order-first sm:flex-1 sm:basis-0"
      >
        {t(status(studio))}
      </p>
      <Button
        type="button"
        className="pointer-coarse:h-11"
        disabled={!studio.dirty || studio.busy !== null || studio.problems.length > 0}
        onClick={() => void studio.save()}
      >
        {studio.busy === 'save' && <Spinner data-icon="inline-start" />}
        {t('studio.save')}
      </Button>
    </div>
  );
}

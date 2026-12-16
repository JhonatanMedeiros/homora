import { Badge } from '@homora/ui/badge';
import { Button } from '@homora/ui/button';
import { Spinner } from '@homora/ui/spinner';
import { t } from '@/i18n/index';

/** Sticks to the bottom while there is something to save or a save is running. */
export function AppearanceSaveBar({
  busy,
  dirty,
  blocked,
  onDiscard,
  onSave,
}: {
  busy: 'save' | 'reset' | 'image' | null;
  dirty: boolean;
  blocked: boolean;
  onDiscard: () => void;
  onSave: () => void;
}) {
  const status = busy
    ? t('appearance.status.saving')
    : blocked
      ? t('appearance.status.blocked')
      : dirty
        ? t('appearance.status.unsaved')
        : t('appearance.status.saved');
  if (!dirty && busy === null) return null;
  return (
    <div className="sticky bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-10 flex flex-col gap-3 rounded-lg border bg-card p-4 shadow-lg sm:flex-row sm:items-center sm:justify-between md:bottom-4">
      <p role="status" className="flex items-center gap-2 text-sm">
        {dirty && !busy && !blocked && (
          <Badge variant="secondary">{t('appearance.status.unsaved')}</Badge>
        )}
        {status}
      </p>
      <div className="flex gap-2">
        <Button
          type="button"
          variant="outline"
          className="pointer-coarse:h-11"
          disabled={busy !== null}
          onClick={onDiscard}
        >
          {t('appearance.discard')}
        </Button>
        <Button
          type="button"
          className="pointer-coarse:h-11"
          disabled={busy !== null || blocked || !dirty}
          onClick={onSave}
        >
          {busy === 'save' && <Spinner data-icon="inline-start" />}
          {t('appearance.save')}
        </Button>
      </div>
    </div>
  );
}

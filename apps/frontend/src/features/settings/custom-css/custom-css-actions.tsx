import { Button } from '@homora/ui/button';
import { Spinner } from '@homora/ui/spinner';
import { t } from '@/i18n/index';

/** What the stylesheet is up to, with the buttons that turn it off or save the draft. */
export function CustomCssActions({
  status,
  busy,
  enabled,
  canSave,
  onReset,
  onSave,
}: {
  status: string;
  busy: 'save' | 'switch' | 'reset' | null;
  enabled: boolean;
  canSave: boolean;
  onReset: () => void;
  onSave: () => void;
}) {
  return (
    <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
      <p role="status" className="text-sm">
        {status}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          className="pointer-coarse:h-11"
          disabled={busy !== null || !enabled}
          onClick={onReset}
        >
          {busy === 'reset' && <Spinner data-icon="inline-start" />}
          {t('css.reset')}
        </Button>
        <Button
          type="button"
          className="pointer-coarse:h-11"
          disabled={busy !== null || !canSave}
          onClick={onSave}
        >
          {busy === 'save' && <Spinner data-icon="inline-start" />}
          {t('css.save')}
        </Button>
      </div>
    </div>
  );
}

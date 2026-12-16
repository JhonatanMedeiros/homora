import { DEFAULT_APPEARANCE, type Appearance } from '@homora/shared';
import { Button } from '@homora/ui/button';
import { Spinner } from '@homora/ui/spinner';
import { t } from '@/i18n/index';
import { sameAppearance } from './appearance';

/** Back to the default look; nothing to do when it is already the default and nothing is edited. */
export function AppearanceResetButton({
  saved,
  dirty,
  busy,
  resetting,
  onReset,
}: {
  saved: Appearance;
  dirty: boolean;
  busy: boolean;
  resetting: boolean;
  onReset: () => void;
}) {
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className="pointer-coarse:h-11"
      disabled={busy || (sameAppearance(saved, DEFAULT_APPEARANCE) && !dirty)}
      onClick={onReset}
    >
      {resetting && <Spinner data-icon="inline-start" />}
      {t('appearance.reset')}
    </Button>
  );
}

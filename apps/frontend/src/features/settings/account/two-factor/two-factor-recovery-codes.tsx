import { toast } from 'sonner';
import { Button } from '@homora/ui/button';
import { t } from '@/i18n/index';

/** The recovery codes, shown once; they cannot be read again. */
export function TwoFactorRecoveryCodes({ codes, onDone }: { codes: string[]; onDone: () => void }) {
  return (
    <div className="flex flex-col gap-3" role="group" aria-labelledby="recovery-title">
      <h3 id="recovery-title" className="font-medium">
        {t('account.recoveryTitle')}
      </h3>
      <p className="text-sm text-muted-foreground">{t('account.recoveryWarning')}</p>
      <ul className="grid grid-cols-2 gap-2 rounded-lg border bg-card p-3 font-mono text-sm">
        {codes.map((recovery) => (
          <li key={recovery}>{recovery}</li>
        ))}
      </ul>
      <div className="flex gap-2">
        <Button
          type="button"
          variant="outline"
          onClick={() =>
            void navigator.clipboard
              ?.writeText(codes.join('\n'))
              .then(() => toast.success(t('account.recoveryCopied')))
              .catch(() => {})
          }
        >
          {t('account.recoveryCopy')}
        </Button>
        <Button type="button" onClick={onDone}>
          {t('account.recoveryDone')}
        </Button>
      </div>
    </div>
  );
}

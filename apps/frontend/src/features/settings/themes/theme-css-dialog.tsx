import { useEffect, useState } from 'react';
import { Button } from '@homora/ui/button';
import { Checkbox } from '@homora/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@homora/ui/dialog';
import { Label } from '@homora/ui/label';
import { appearance as routes } from '@homora/contracts';
import { api, apiErrorText } from '@/lib/api-client';
import { t } from '@/i18n';
import { useCustomCss } from '../custom-css/index';
import type { CatalogEntry } from './catalog-entries';
import { ThemeCssDiff } from './theme-css-diff';

/**
 * The one way a theme's stylesheet starts running: read here as text, compared with what runs
 * now, and activated by an explicit choice.
 */
export function ThemeCssDialog({ entry, onClose }: { entry: CatalogEntry; onClose: () => void }) {
  const current = useCustomCss();
  const [css, setCss] = useState<string | null>(null);
  const [consent, setConsent] = useState(false);
  const [status, setStatus] = useState<'idle' | 'sending' | 'done'>('idle');
  const [error, setError] = useState('');

  useEffect(() => {
    api.request(routes.themeCss, { params: { id: entry.id } }).then(
      (answer) => setCss(answer.css),
      (failure) => setError(apiErrorText(failure, t('themes.cssLoadFailed'))),
    );
  }, [entry.id]);

  async function activate(text: string) {
    setStatus('sending');
    setError('');
    const result = await current.activate(text);
    setStatus(result.ok ? 'done' : 'idle');
    if (!result.ok) setError(result.problem ? t(`css.problem.${result.problem}`) : result.message);
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent showCloseButton={false} className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t('themes.cssTitle', { name: entry.name })}</DialogTitle>
          <DialogDescription>{t('themes.cssScope')}</DialogDescription>
        </DialogHeader>
        {css !== null && current.loaded && (
          <>
            <h3 className="text-sm font-medium">{t('themes.cssThemeText')}</h3>
            <pre
              tabIndex={0}
              className="max-h-48 overflow-auto rounded-md border p-2 font-mono text-xs break-all whitespace-pre-wrap"
            >
              {css}
            </pre>
            <h3 className="text-sm font-medium">{t('themes.cssDiff')}</h3>
            <ThemeCssDiff current={current.css} next={css} />
            <Label className="min-h-11 gap-2">
              <Checkbox checked={consent} onCheckedChange={(value) => setConsent(value === true)} />
              {t('themes.cssConsent')}
            </Label>
          </>
        )}
        <p role="status" className="text-sm">
          {status === 'done' && t('themes.cssActivated')}
        </p>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" className="pointer-coarse:h-11" onClick={onClose}>
            {t('themes.close')}
          </Button>
          <Button
            type="button"
            className="pointer-coarse:h-11"
            disabled={css === null || !consent || status !== 'idle'}
            onClick={() => css !== null && void activate(css)}
          >
            {t('themes.cssActivate')}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

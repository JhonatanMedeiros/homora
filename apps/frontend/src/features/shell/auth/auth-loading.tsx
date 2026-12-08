import { BrandGlyph } from '@/components/brand-mark';
import { t } from '@/i18n';

/**
 * Shown while the session is being checked, with the same mark `index.html` draws first. Nothing
 * of the sign-in page appears: someone already signed in should never see it flash.
 */
export function AuthLoading() {
  return (
    <main role="status" className="grid min-h-svh place-items-center bg-background">
      <span className="sr-only">{t('auth.connecting')}</span>
      <BrandGlyph size={40} />
      <span
        aria-hidden="true"
        className="auth-loading fixed top-[calc(50%+2.5rem)] left-[calc(50%-0.625rem)] size-5 rounded-full border-2 border-muted border-t-primary"
      />
    </main>
  );
}

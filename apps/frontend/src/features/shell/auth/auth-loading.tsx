import { t } from '@/i18n';

/**
 * Shown while the session is being checked, with the same mark `index.html` draws first. Nothing
 * of the sign-in page appears: someone already signed in should never see it flash. The name sits
 * out of flow so the 40px glyph stays where the boot mark was.
 */
export function AuthLoading() {
  return (
    <main className="auth-loading relative grid min-h-svh place-items-center bg-background text-foreground">
      <p role="status" className="sr-only">
        {t('auth.connecting')}
      </p>
      <svg width={40} height={40} viewBox="0 0 28 28" aria-hidden="true" className="shrink-0">
        <path d="M14 3.4 22.36 8.23 14 13.05 5.64 8.23Z" fill="currentColor" />
        <path d="M4.82 9.65 13.18 14.48v9.65L4.82 19.3Z" fill="currentColor" />
        <path className="auth-gate-ember fill-primary" d="M23.18 9.65v9.65l-8.36 4.83v-9.65Z" />
      </svg>
      <span
        aria-hidden="true"
        className="auth-gate-word pointer-events-none absolute top-[calc(50%+1.75rem)] text-lg font-semibold tracking-tight"
      >
        Homora
      </span>
    </main>
  );
}

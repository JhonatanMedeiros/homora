import type { Appearance, ThemeName } from '@homora/shared';
import { Button } from '@homora/ui/button';
import { t } from '@/i18n';
import { AppearanceScopeBox } from './appearance-scope-box';

/** A small card painted with the colors being edited, before they are saved. */
export function AppearancePreview({
  appearance,
  theme,
}: {
  appearance: Appearance;
  theme: ThemeName;
}) {
  return (
    <aside className="order-first xl:sticky xl:top-6 xl:order-none xl:w-72 xl:shrink-0">
      <div className="flex flex-col gap-2 rounded-lg border bg-card p-4">
        <span className="font-mono text-xs text-muted-foreground">{t('appearance.preview')}</span>
        <AppearanceScopeBox
          appearance={appearance}
          theme={theme}
          data-testid="appearance-preview"
          className="rounded-lg border p-4"
        >
          <div className="flex items-center justify-between gap-3 rounded-lg border bg-card p-3 text-card-foreground">
            <div className="flex min-w-0 flex-col gap-0.5">
              <span className="truncate text-sm font-medium">{t('appearance.previewCard')}</span>
              <span className="text-sm text-muted-foreground">
                {t('appearance.previewCardText')}
              </span>
            </div>
            <Button size="sm" className="pointer-coarse:h-11">
              {t('appearance.previewAction')}
            </Button>
          </div>
          <p className="mt-3 text-sm text-accent-text">{t('appearance.accent')}</p>
          <p className="text-sm text-muted-foreground">{t('appearance.previewMuted')}</p>
        </AppearanceScopeBox>
      </div>
    </aside>
  );
}

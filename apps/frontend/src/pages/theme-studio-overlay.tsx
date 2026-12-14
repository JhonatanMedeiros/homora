import { Suspense, lazy } from 'react';
import { setThemeStudioOpen, useThemeStudioOpen } from '@/features/settings/studio/studio-store';
import { StudioPagePreview } from './studio-page-preview';
import type { useShellState } from './use-shell-state';

const ThemeStudio = lazy(() =>
  import('@/features/settings/studio/theme-studio').then((module) => ({
    default: module.ThemeStudio,
  })),
);

type Shell = ReturnType<typeof useShellState>;

/** Downloads and shows the Theme Studio over whatever page asked for it. */
export function ThemeStudioOverlay({ data, viewPrefs }: Pick<Shell, 'data' | 'viewPrefs'>) {
  const open = useThemeStudioOpen();
  if (!open) return null;
  return (
    <Suspense fallback={null}>
      <ThemeStudio
        renderPage={(pageId) => (
          <StudioPagePreview data={data} view={viewPrefs.view} pageId={pageId} />
        )}
        onClose={() => setThemeStudioOpen(false)}
      />
    </Suspense>
  );
}

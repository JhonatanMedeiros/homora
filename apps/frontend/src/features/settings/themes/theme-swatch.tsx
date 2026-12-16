import type { Appearance } from '@homora/shared';
import { AppearanceScopeBox } from '../appearance-scope-box';

/** A small picture of a look in both themes; decoration next to the theme's name. */
export function ThemeSwatch({ appearance }: { appearance: Appearance }) {
  return (
    <div aria-hidden="true" className="grid grid-cols-2 overflow-hidden rounded-md border">
      {(['light', 'dark'] as const).map((theme) => (
        <AppearanceScopeBox
          key={theme}
          appearance={appearance}
          theme={theme}
          className="flex flex-col gap-1.5 p-2"
        >
          <div
            data-homora="service-card"
            className="service-surface flex items-center gap-1.5 border bg-card p-2"
          >
            <span className="size-2.5 rounded-full bg-primary" />
            <span className="h-1.5 flex-1 rounded-full bg-foreground/70" />
          </div>
          <div data-homora="service-card" className="service-surface border bg-card p-2">
            <div className="h-1.5 w-2/3 rounded-full bg-muted-foreground" />
          </div>
          <span className="h-3 w-10 rounded-md bg-primary" />
        </AppearanceScopeBox>
      ))}
    </div>
  );
}

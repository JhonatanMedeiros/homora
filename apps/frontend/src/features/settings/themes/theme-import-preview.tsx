import type { Appearance, ContrastProblem, ThemeImport } from '@homora/shared';
import { t } from '@/i18n';
import { ContrastProblems } from '../appearance-notices';
import { ThemeSwatch } from './theme-swatch';

type Props = { read: ThemeImport; appearance: Appearance; problems: ContrastProblem[] };

/** What the file holds, before it is added: both modes, what is missing and its CSS as text. */
export function ThemeImportPreview({ read, appearance, problems }: Props) {
  return (
    <div className="flex flex-col gap-3">
      <figure className="flex flex-col gap-1">
        <ThemeSwatch appearance={appearance} />
        <figcaption className="text-sm text-muted-foreground">
          {t('themes.preview', { name: read.name })}
        </figcaption>
      </figure>
      <ul className="flex flex-col gap-1 text-sm empty:hidden">
        {read.missingWallpaper && <li>{t('themes.missingWallpaper')}</li>}
        {read.cssProblem && (
          <li>
            {t('themes.cssRejected')} {t(`css.problem.${read.cssProblem}`)}
          </li>
        )}
        {read.css !== null && <li>{t('themes.cssStored')}</li>}
      </ul>
      {read.css !== null && (
        <pre
          tabIndex={0}
          aria-label={t('themes.cssText')}
          className="max-h-32 overflow-auto rounded-md border p-2 font-mono text-xs break-all whitespace-pre-wrap"
        >
          {read.css}
        </pre>
      )}
      {problems.length > 0 && (
        <div>
          <p className="text-sm font-medium">{t('themes.importUnreadable')}</p>
          <ContrastProblems problems={problems} />
        </div>
      )}
    </div>
  );
}

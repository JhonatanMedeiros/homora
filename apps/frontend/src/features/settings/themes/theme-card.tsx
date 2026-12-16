import { Ellipsis, Star } from 'lucide-react';
import { Badge } from '@homora/ui/badge';
import { Button } from '@homora/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@homora/ui/dropdown-menu';
import type { Appearance } from '@homora/shared';
import { t } from '@/i18n';
import type { CatalogEntry } from './catalog-entries';
import { ThemeSwatch } from './theme-swatch';

export type CardAction = 'apply' | 'edit' | 'duplicate' | 'rename' | 'export' | 'css' | 'delete';

type Props = {
  entry: CatalogEntry;
  appearance: Appearance;
  inUse: boolean;
  hasCss: boolean;
  /** The pages that start from this theme. */
  pages: string[];
  favorite: boolean;
  onFavorite: () => void;
  onAction: (action: CardAction) => void;
};

function MoreActions({ entry, hasCss, onAction }: Pick<Props, 'entry' | 'hasCss' | 'onAction'>) {
  const local = entry.kind === 'local';
  const item = (action: CardAction, label: string) => (
    <DropdownMenuItem className="pointer-coarse:min-h-11" onSelect={() => onAction(action)}>
      {label}
    </DropdownMenuItem>
  );
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="ml-auto pointer-coarse:size-11"
          aria-label={t('themes.more', { name: entry.name })}
        >
          <Ellipsis />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {item('duplicate', t('themes.duplicate'))}
        {local && item('rename', t('themes.rename'))}
        {item('export', t('themes.export'))}
        {hasCss && item('css', t('themes.reviewCss'))}
        {local && item('delete', t('themes.delete'))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function ThemeCard(props: Props) {
  const { entry, appearance, inUse, hasCss, pages, favorite, onFavorite, onAction } = props;
  const { name } = entry;
  return (
    <li className="flex min-w-0 flex-col gap-2 rounded-lg border bg-card p-3">
      <ThemeSwatch appearance={appearance} />
      <div className="flex items-start gap-2">
        <h3 className="min-w-0 flex-1 pt-1 text-sm font-medium break-words">{name}</h3>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="pointer-coarse:size-11"
          aria-label={t('themes.favorite', { name })}
          aria-pressed={favorite}
          onClick={onFavorite}
        >
          <Star className={favorite ? 'fill-current text-accent-text' : undefined} />
        </Button>
      </div>
      <div className="flex min-h-5 flex-wrap gap-1">
        {inUse && <Badge>{t('themes.badge.inUse')}</Badge>}
        {entry.kind === 'official' && (
          <Badge variant="secondary">{t('themes.badge.official')}</Badge>
        )}
        {hasCss && <Badge variant="outline">{t('themes.badge.css')}</Badge>}
      </div>
      {pages.length > 0 && (
        <p className="text-xs text-muted-foreground">
          {t('pageLook.usedOn', { names: pages.join(', ') })}
        </p>
      )}
      <div className="mt-auto flex items-center gap-2">
        <Button
          type="button"
          size="sm"
          className="pointer-coarse:h-11"
          disabled={inUse}
          aria-label={t('themes.applyNamed', { name })}
          onClick={() => onAction('apply')}
        >
          {t('themes.apply')}
        </Button>
        {entry.kind !== 'official' && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="pointer-coarse:h-11"
            aria-label={t('themes.editNamed', { name })}
            onClick={() => onAction('edit')}
          >
            {t('themes.edit')}
          </Button>
        )}
        <MoreActions entry={entry} hasCss={hasCss} onAction={onAction} />
      </div>
    </li>
  );
}

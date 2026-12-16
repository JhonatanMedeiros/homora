import { Plus, Star, Upload } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { Input } from '@homora/ui/input';
import { Toggle } from '@homora/ui/toggle';
import { t } from '@/i18n';

type Props = {
  query: string;
  onQuery: (query: string) => void;
  favoritesOnly: boolean;
  onFavoritesOnly: (value: boolean) => void;
  onNew: () => void;
  onImport: () => void;
};

export function ThemeCatalogToolbar(props: Props) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <Input
          type="search"
          className="min-w-40 flex-1 sm:max-w-xs pointer-coarse:h-11"
          aria-label={t('themes.search')}
          placeholder={t('themes.search')}
          value={props.query}
          onChange={(event) => props.onQuery(event.target.value)}
        />
        <Toggle
          variant="outline"
          className="pointer-coarse:h-11"
          pressed={props.favoritesOnly}
          onPressedChange={props.onFavoritesOnly}
        >
          <Star />
          {t('themes.favoritesOnly')}
        </Toggle>
        <Button type="button" className="pointer-coarse:h-11 sm:ml-auto" onClick={props.onNew}>
          <Plus data-icon="inline-start" />
          {t('themes.new')}
        </Button>
        <Button
          type="button"
          variant="outline"
          className="pointer-coarse:h-11"
          onClick={props.onImport}
        >
          <Upload data-icon="inline-start" />
          {t('themes.import')}
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">{t('themes.favoritesNote')}</p>
    </div>
  );
}

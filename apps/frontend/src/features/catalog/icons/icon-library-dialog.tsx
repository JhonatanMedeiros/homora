import { useState } from 'react';
import { Button } from '@homora/ui/button';
import { Input } from '@homora/ui/input';
import { ResponsiveDialog } from '@/components/responsive-dialog';
import { t } from '@/i18n';
import { IconBatch } from './icon-batch';
import { IconItem } from './icon-item';
import { useIconLibrary } from './use-icon-library';

export function IconLibraryDialog({ onClose }: { onClose: () => void }) {
  const library = useIconLibrary();
  const [search, setSearch] = useState('');
  const wanted = search.trim().toLocaleLowerCase();
  const shown = library.icons?.filter((icon) => icon.name.toLocaleLowerCase().includes(wanted));
  return (
    <ResponsiveDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={t('iconLibrary.title')}
      description={t('iconLibrary.description')}
      size="wide"
    >
      <div className="flex flex-col gap-4">
        <IconBatch library={library} />
        {library.error && (
          <p role="alert" className="text-sm text-destructive">
            {library.error}
          </p>
        )}
        {library.loadFailed && (
          <div className="flex flex-wrap items-center gap-2">
            <p role="alert" className="text-sm text-destructive">
              {t('iconLibrary.loadFailed')}
            </p>
            <Button type="button" variant="outline" onClick={library.reload}>
              {t('iconLibrary.retry')}
            </Button>
          </div>
        )}
        {library.icons && library.icons.length > 0 && (
          <Input
            type="search"
            value={search}
            aria-label={t('iconLibrary.search')}
            placeholder={t('iconLibrary.search')}
            onChange={(event) => setSearch(event.target.value)}
          />
        )}
        {library.icons?.length === 0 && (
          <p className="text-sm text-muted-foreground">{t('iconLibrary.empty')}</p>
        )}
        {shown && library.icons!.length > 0 && shown.length === 0 && (
          <p role="status" className="text-sm text-muted-foreground">
            {t('iconLibrary.noMatch')}
          </p>
        )}
        <ul className="flex flex-col gap-2">
          {shown?.map((icon) => (
            <IconItem key={icon.id} icon={icon} library={library} />
          ))}
        </ul>
      </div>
    </ResponsiveDialog>
  );
}

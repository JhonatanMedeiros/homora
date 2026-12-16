import { Button } from '@homora/ui/button';
import { t } from '@/i18n';
import type { PageRow } from '@/features/workspace/home-pages/use-pages';
import type { Studio } from './use-studio';

type Props = { studio: Studio; pages: PageRow[]; onEdit: (pageId: number) => void };

/** After a refused save: which pages stand in the way, each one a step away. */
export function StudioBlockedPages({ studio, pages, onEdit }: Props) {
  const blocked = pages.filter((page) => studio.blockedPages.includes(page.id));
  if (blocked.length === 0) return null;
  return (
    <div role="alert" className="flex flex-wrap items-center gap-2 px-4 pt-3 text-sm">
      <p className="basis-full">
        {t('pageLook.blocked', { names: blocked.map((page) => page.name).join(', ') })}
      </p>
      {blocked.map((page) => (
        <Button
          key={page.id}
          type="button"
          variant="outline"
          size="sm"
          className="pointer-coarse:h-11"
          onClick={() => onEdit(page.id)}
        >
          {t('pageLook.editPage', { name: page.name })}
        </Button>
      ))}
    </div>
  );
}

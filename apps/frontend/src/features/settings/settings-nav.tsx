import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Link } from 'react-router';
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from '@homora/ui/item';
import { cn } from '@homora/ui/lib/utils';
import { PageHeader } from '@/components/page-header';
import { isPlaygroundMode } from '@/lib/runtime-mode';
import { t } from '@/i18n';
import { settingsPath, settingsSections, type SettingsSection } from './sections';
import { SettingsSearch } from './settings-search';

/** The title and search; on phones they give way once a subpage is open. */
export function SettingsHeader({ open }: { open: boolean }) {
  return (
    <div className={cn(open && 'hidden md:block')}>
      <PageHeader
        title={t('settings.title')}
        description={t('settings.description')}
        actions={<SettingsSearch />}
      />
    </div>
  );
}

const PLAYGROUND_SETTINGS = new Set<SettingsSection>(['appearance', 'home', 'topbar']);

/** A list of sections on phones, tabs above the page from `md` up. */
export function SettingsNav({
  open,
  current,
}: {
  open: SettingsSection | null;
  current: SettingsSection;
}) {
  const visible = isPlaygroundMode()
    ? settingsSections.filter((section) => PLAYGROUND_SETTINGS.has(section.id))
    : settingsSections;
  return (
    <nav aria-label={t('settings.title')} className="flex flex-col gap-6">
      <ItemGroup className={cn('gap-2 md:hidden', open && 'hidden')}>
        {visible.map((section) => (
          <Item key={section.id} asChild variant="outline" size="sm">
            <Link to={settingsPath(section.id)}>
              <ItemMedia variant="icon">
                <section.icon aria-hidden="true" />
              </ItemMedia>
              <ItemContent>
                <ItemTitle>{t(section.title)}</ItemTitle>
                <ItemDescription>{t(section.description)}</ItemDescription>
              </ItemContent>
              <ChevronRight aria-hidden="true" className="size-4 text-muted-foreground" />
            </Link>
          </Item>
        ))}
      </ItemGroup>
      <ul className="-mt-2 hidden gap-1 overflow-x-auto border-b [scrollbar-width:none] md:flex [&::-webkit-scrollbar]:hidden">
        {visible.map((section) => (
          <li key={section.id}>
            <Link
              to={settingsPath(section.id)}
              aria-current={open === section.id ? 'page' : undefined}
              className={cn(
                '-mb-px inline-flex min-h-11 items-center gap-2 whitespace-nowrap border-b-2 border-transparent px-3 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground',
                current === section.id && 'border-primary text-foreground',
              )}
            >
              {t(section.title)}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Leads back from a subpage to the list of sections, on phones only. */
export function SettingsBackLink() {
  return (
    <Link
      to={settingsPath()}
      className="-ml-1 inline-flex min-h-11 w-fit items-center gap-1 text-sm font-medium md:hidden"
    >
      <ChevronLeft aria-hidden="true" className="size-4" />
      {t('settings.title')}
    </Link>
  );
}

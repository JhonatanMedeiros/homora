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
import { UnderlineTabs } from '@/components/underline-tabs';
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
      <UnderlineTabs
        active={current}
        items={visible.map((section) => ({
          id: section.id,
          label: t(section.title),
          to: settingsPath(section.id),
        }))}
        className="-mt-2 hidden md:flex"
      />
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

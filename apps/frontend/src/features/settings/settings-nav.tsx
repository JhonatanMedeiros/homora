import { ChevronLeft, ChevronRight, SlidersHorizontal } from 'lucide-react';
import { Link } from 'react-router';
import { Button } from '@homora/ui/button';
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from '@homora/ui/item';
import { PageHeader } from '@/components/page-header';
import { UnderlineTabs } from '@/components/underline-tabs';
import { isPlaygroundMode } from '@/lib/runtime-mode';
import { t } from '@/i18n';
import {
  accountPath,
  settingsGroups,
  settingsPath,
  settingsSections,
  type SettingsSection,
} from './sections';
import { SettingsSearch } from './settings-search';

export function SettingsHeader({ open }: { open: boolean }) {
  return (
    <div className={open ? 'hidden lg:block' : undefined}>
      <PageHeader
        title={t('settings.title')}
        description={t('settings.description')}
        actions={
          <>
            <SettingsSearch />
            <Button variant="outline" asChild>
              <Link to={accountPath('see')}>
                <SlidersHorizontal data-icon="inline-start" aria-hidden="true" />
                {t('account.section.see')}
              </Link>
            </Button>
          </>
        }
      />
    </div>
  );
}

export function SettingsNav({ current, open }: { current: SettingsSection; open: boolean }) {
  const playground = isPlaygroundMode();
  const groups = settingsGroups.flatMap(({ label, sections }) => {
    const items = sections.flatMap((id) =>
      settingsSections.filter((item) => item.id === id && (!playground || id === 'visual')),
    );
    return items.length > 0 ? [{ label, items }] : [];
  });
  return (
    <nav aria-label={t('settings.title')} className={open ? 'hidden lg:block' : undefined}>
      {!open && (
        <div className="flex flex-col gap-5 lg:hidden">
          {groups.map(({ label, items }) => (
            <div key={label} className="flex flex-col gap-2">
              <h2 className="text-sm font-semibold text-muted-foreground">{t(label)}</h2>
              <ItemGroup className="gap-2">
                {items.map(({ id, icon: Icon, title, description }) => (
                  <Item
                    key={id}
                    asChild
                    variant="outline"
                    size="sm"
                    className="flex-nowrap bg-card"
                  >
                    <Link to={settingsPath(id)}>
                      <ItemMedia variant="icon">
                        <Icon aria-hidden="true" />
                      </ItemMedia>
                      <ItemContent className="min-w-0">
                        <ItemTitle>{t(title)}</ItemTitle>
                        <ItemDescription className="line-clamp-none text-wrap">
                          {t(description)}
                        </ItemDescription>
                      </ItemContent>
                      <ChevronRight
                        aria-hidden="true"
                        className="size-4 shrink-0 text-muted-foreground"
                      />
                    </Link>
                  </Item>
                ))}
              </ItemGroup>
            </div>
          ))}
        </div>
      )}
      <UnderlineTabs
        active={current}
        items={groups.flatMap(({ items }) =>
          items.map(({ id, title }) => ({ id, label: t(title), to: settingsPath(id) })),
        )}
        className="hidden lg:flex"
      />
    </nav>
  );
}

export function SettingsSectionHeader({ section }: { section: SettingsSection }) {
  const item = settingsSections.find(({ id }) => id === section);
  return (
    <div className="flex flex-col gap-2 lg:hidden">
      <Button asChild variant="ghost" className="-ml-3 w-fit">
        <Link to={settingsPath()}>
          <ChevronLeft data-icon="inline-start" aria-hidden="true" />
          {t('settings.title')}
        </Link>
      </Button>
      {item && <PageHeader title={t(item.title)} description={t(item.description)} />}
    </div>
  );
}

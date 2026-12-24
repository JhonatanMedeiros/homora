import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Link, NavLink } from 'react-router';
import { cn } from '@homora/ui/lib/utils';
import { PageHeader } from '@/components/page-header';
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

const PLAYGROUND_SETTINGS = new Set<SettingsSection>(['visual']);

const rowClass = (active: boolean) =>
  cn(
    'flex min-h-14 items-center justify-between gap-3 rounded-md px-2.5 py-2 text-sm',
    active ? 'bg-primary/15 text-accent-text' : 'hover:bg-accent',
  );

function SectionRow({
  active,
  title,
  description,
}: {
  active: boolean;
  title: string;
  description: string;
}) {
  return (
    <>
      <span className="min-w-0">
        <span className="block font-medium">{title}</span>
        <span
          className={cn('block text-xs', active ? 'text-accent-text/80' : 'text-muted-foreground')}
        >
          {description}
        </span>
      </span>
      <ChevronRight
        aria-hidden="true"
        className="size-4 shrink-0 text-muted-foreground md:hidden"
      />
    </>
  );
}

/** One row in the settings list. The same list is the phone screen and the wide side rail. */
function SectionLink({
  to,
  title,
  description,
  match,
}: {
  to: string;
  title: string;
  description: string;
  /** When false, the row never shows as the open page. Profile lives on another route. */
  match: boolean;
}) {
  if (!match) {
    return (
      <Link to={to} className={rowClass(false)}>
        <SectionRow active={false} title={title} description={description} />
      </Link>
    );
  }
  return (
    <NavLink to={to} className={({ isActive }) => rowClass(isActive)}>
      {({ isActive }) => <SectionRow active={isActive} title={title} description={description} />}
    </NavLink>
  );
}

/** Grouped list of installation settings, plus the way to this browser's preferences. */
export function SettingsNav({ open }: { open: SettingsSection | null }) {
  const playground = isPlaygroundMode();
  const visible = playground
    ? settingsSections.filter((section) => PLAYGROUND_SETTINGS.has(section.id))
    : settingsSections;
  const groups = settingsGroups.flatMap((group) => {
    const sections = group.sections.flatMap((id) => visible.filter((section) => section.id === id));
    return sections.length === 0 ? [] : [{ label: group.label, sections }];
  });
  return (
    <nav
      aria-label={t('settings.title')}
      className={cn('flex flex-col gap-4', open && 'hidden md:flex')}
    >
      <div className="flex flex-col gap-1">
        <p className="px-2.5 font-mono text-xs text-muted-foreground">
          {t('settings.group.browser')}
        </p>
        <SectionLink
          to={accountPath('see')}
          title={t('account.section.see')}
          description={t('account.section.seeHint')}
          match={false}
        />
      </div>
      {groups.map((group) => (
        <div key={group.label} className="flex flex-col gap-1">
          <p className="px-2.5 font-mono text-xs text-muted-foreground">{t(group.label)}</p>
          {group.sections.map((section) => (
            <SectionLink
              key={section.id}
              to={settingsPath(section.id)}
              title={t(section.title)}
              description={t(section.description)}
              match
            />
          ))}
        </div>
      ))}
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

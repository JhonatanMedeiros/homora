import type { NavigateFunction } from 'react-router';
import { AlertsBell } from '@/features/shell/alerts/index';
import { PageTabs } from '@/features/workspace/home-pages/index';
import { SafeModeBanner } from '@/features/settings/safe-mode-banner';
import { settingsPath } from '@/features/settings/sections';
import { Button } from '@homora/ui/button';
import { t } from '@/i18n';
import type { NavId } from '@/features/shell/app-nav';
import type { useShellState } from './use-shell-state';

type Shell = ReturnType<typeof useShellState>;

/** The page tabs, with how many cards each holds and how many are down. */
export function ShellPageTabs({ data, viewPrefs }: Pick<Shell, 'data' | 'viewPrefs'>) {
  // Holds the height of the tabs while they load, so the page does not jump when they arrive.
  if (data.pages.length === 0)
    return <div aria-hidden="true" className="h-10 pointer-coarse:h-12" />;
  return (
    <PageTabs
      pages={data.pages}
      activeId={data.activePageId}
      onSelect={(id) => {
        data.selectPage(id);
        if (viewPrefs.arrange !== 'group') viewPrefs.setArrange('group');
      }}
      counts={(pageId) => {
        const onThis = data.services.filter((s) => data.pageIdOf(s.category) === pageId);
        const down = onThis.filter(
          (s) => data.statuses[s.id]?.status === 'unavailable' && !data.blockedIds.has(s.id),
        ).length;
        return { total: onThis.length, down };
      }}
      onChanged={() => data.refresh()}
    />
  );
}

export function ShellAlerts({
  navigate,
  go,
}: {
  navigate: NavigateFunction;
  go: (id: NavId) => void;
}) {
  return (
    <AlertsBell
      onService={(id, probe) => {
        void navigate(probe ? '/manage/probes' : `/services/${id}`);
      }}
      onProposals={() => go('agents')}
    />
  );
}

export function ShellSafeMode({ navigate }: { navigate: NavigateFunction }) {
  return (
    <SafeModeBanner
      onEdit={() => {
        void navigate(settingsPath('appearance'), { state: { advanced: true } });
        window.setTimeout(
          () => document.querySelector('#ui-css')?.scrollIntoView({ behavior: 'smooth' }),
          150,
        );
      }}
    />
  );
}

export function ShellNotFound({ onHome }: { onHome: () => void }) {
  return (
    <section>
      <h1 className="text-3xl">{t('route.notFound')}</h1>
      <Button className="mt-4" onClick={onHome}>
        {t('route.home')}
      </Button>
    </section>
  );
}

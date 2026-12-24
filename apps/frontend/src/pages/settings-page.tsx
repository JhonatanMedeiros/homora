import { useParams } from 'react-router';
import { cn } from '@homora/ui/lib/utils';
import { PublicStatusSettings } from '@/features/monitoring/public-status/index';
import { isSettingsSection, type SettingsSection } from '@/features/settings/sections';
import { SettingsBackLink, SettingsHeader, SettingsNav } from '@/features/settings/settings-nav';
import { SettingsPanel } from '@/features/settings/settings-panel';
import {
  ConfigTransfer,
  RestoreRehearsalCard,
  MigrationSimulationCard,
  ShareCopyCard,
} from '@/features/catalog/transfer/index';
import { isPlaygroundMode } from '@/lib/runtime-mode';
import { t } from '@/i18n';

const PLAYGROUND_SAFE_SECTIONS = new Set<SettingsSection>(['visual']);

/**
 * Settings is a grouped list. On phones the list and each subpage take turns; from `md` up the
 * list stays beside the page. The subpage is always in the URL, so it can be linked.
 */
export function SettingsPage({ onImported }: { onImported: () => void | Promise<void> }) {
  const param = useParams().section;
  const playground = isPlaygroundMode();
  const rawOpen: SettingsSection | null = isSettingsSection(param) ? param : null;
  const open: SettingsSection | null =
    rawOpen && (!playground || PLAYGROUND_SAFE_SECTIONS.has(rawOpen)) ? rawOpen : null;
  // Wide screens always show a subpage; phones show the list until one is chosen.
  const current = open ?? 'visual';
  return (
    <section aria-label={t('settings.title')} className="flex flex-col gap-6">
      <SettingsHeader open={open !== null} />
      <div className="flex flex-col gap-6 md:grid md:grid-cols-[15rem_minmax(0,1fr)] md:items-start md:gap-8">
        <SettingsNav open={open} />
        <div className={cn('flex min-w-0 flex-col gap-6', !open && 'hidden md:flex')}>
          <SettingsBackLink />
          <SettingsPanel section={current} onHomeChanged={onImported} />
          {!playground && current === 'public' && <PublicStatusSettings />}
          {!playground && current === 'backup' && <ConfigTransfer onImported={onImported} />}
          {!playground && current === 'backup' && <ShareCopyCard />}
          {!playground && current === 'backup' && <RestoreRehearsalCard />}
          {!playground && current === 'backup' && <MigrationSimulationCard />}
        </div>
      </div>
    </section>
  );
}

import { useParams } from 'react-router';
import { cn } from '@homora/ui/lib/utils';
import { PublicStatusSettings } from '@/features/monitoring/public-status/index';
import { isSettingsSection, type SettingsSection } from '@/features/settings/sections';
import {
  SettingsHeader,
  SettingsNav,
  SettingsSectionHeader,
} from '@/features/settings/settings-nav';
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

export function SettingsPage({ onImported }: { onImported: () => void | Promise<void> }) {
  const param = useParams().section;
  const playground = isPlaygroundMode();
  const rawOpen: SettingsSection | null = isSettingsSection(param) ? param : null;
  const open: SettingsSection | null =
    rawOpen && (!playground || PLAYGROUND_SAFE_SECTIONS.has(rawOpen)) ? rawOpen : null;
  // Desktop opens Visual by default. Narrow screens start at the section list.
  const current = open ?? 'visual';
  return (
    <section aria-label={t('settings.title')} className="flex flex-col gap-6">
      <SettingsHeader open={open !== null} />
      <SettingsNav current={current} open={open !== null} />
      <div className={cn('flex min-w-0 flex-col gap-6', !open && 'hidden lg:flex')}>
        {open && <SettingsSectionHeader section={open} />}
        <SettingsPanel section={current} onHomeChanged={onImported} />
        {!playground && current === 'public' && <PublicStatusSettings />}
        {!playground && current === 'backup' && <ConfigTransfer onImported={onImported} />}
        {!playground && current === 'backup' && <ShareCopyCard />}
        {!playground && current === 'backup' && <RestoreRehearsalCard />}
        {!playground && current === 'backup' && <MigrationSimulationCard />}
      </div>
    </section>
  );
}

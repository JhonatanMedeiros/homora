import { useParams } from 'react-router';
import { cn } from '@homora/ui/lib/utils';
import { PublicStatusSettings } from '@/features/monitoring/public-status/public-status-settings';
import { isSettingsSection, type SettingsSection } from '@/features/settings/sections';
import { SettingsBackLink, SettingsHeader, SettingsNav } from '@/features/settings/settings-nav';
import { SettingsPanel } from '@/features/settings/settings-panel';
import { ConfigTransfer } from '@/features/catalog/transfer/config-transfer';
import { t } from '@/i18n';

/**
 * Settings has a few short tabs. On phones the list and each subpage take turns on screen; from `md`
 * up the tabs sit above the page. The subpage is always in the URL, so it can be linked and reached
 * from the palette.
 */
export function SettingsPage({ onImported }: { onImported: () => void | Promise<void> }) {
  const param = useParams().section;
  const open: SettingsSection | null = isSettingsSection(param) ? param : null;
  // Wide screens always show a subpage; phones show the list until one is chosen.
  const current = open ?? 'appearance';
  return (
    <section aria-label={t('settings.title')} className="flex flex-col gap-6">
      <SettingsHeader open={open !== null} />
      <SettingsNav open={open} current={current} />
      <div className={cn('flex min-w-0 flex-col gap-6', !open && 'hidden md:flex')}>
        <SettingsBackLink />
        <SettingsPanel section={current} onHomeChanged={onImported} />
        {current === 'public' && <PublicStatusSettings />}
        {current === 'backup' && <ConfigTransfer onImported={onImported} />}
      </div>
    </section>
  );
}

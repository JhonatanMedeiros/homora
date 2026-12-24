import { UPTIME_RANGES } from '@homora/shared';
import { Switch } from '@homora/ui/switch';
import { useViewPreferences } from '@/hooks/use-view-preferences';
import { t } from '@/i18n/index';
import { OnboardingSettings } from '@/features/settings/onboarding/index';
import { PagesSettings } from './pages-settings';
import { Segmented } from '../segmented';
import { SettingRow, SettingsGroup } from '@/components/setting-row';

/** How this browser lists services. Pages of the installation live on their own screen. */
export function HomeViewSettings() {
  const {
    view,
    setView,
    showDescriptions,
    setShowDescriptions,
    uptimeRange,
    setUptimeRange,
    collapseHealthy,
    setCollapseHealthy,
    problemsFirst,
    setProblemsFirst,
  } = useViewPreferences();
  return (
    <div className="flex flex-col gap-8">
      <SettingsGroup
        id="ui-home"
        title={t('settings.ui.home')}
        hint={t('settings.ui.browserShort')}
      >
        <SettingRow label={t('settings.ui.layout')} description={t('settings.ui.layoutHint')}>
          <Segmented
            label={t('settings.ui.layout')}
            value={view}
            onChange={setView}
            options={[
              { value: 'tiles', label: t('view.compact') },
              { value: 'list', label: t('view.list') },
              { value: 'cards', label: t('view.cards') },
              { value: 'grid', label: t('view.grid') },
              { value: 'table', label: t('view.table') },
            ]}
          />
        </SettingRow>
        <SettingRow
          htmlFor="ui-descriptions"
          label={t('settings.ui.descriptions')}
          description={t('settings.ui.descriptionsHint')}
        >
          <Switch
            id="ui-descriptions"
            checked={showDescriptions}
            disabled={view !== 'cards'}
            onCheckedChange={setShowDescriptions}
          />
        </SettingRow>
        <SettingRow
          htmlFor="ui-collapse-healthy"
          label={t('settings.ui.collapseHealthy')}
          description={t('settings.ui.collapseHealthyHint')}
        >
          <Switch
            id="ui-collapse-healthy"
            checked={collapseHealthy}
            onCheckedChange={setCollapseHealthy}
          />
        </SettingRow>
        <SettingRow
          htmlFor="ui-problems-first"
          label={t('settings.ui.problemsFirst')}
          description={t('settings.ui.problemsFirstHint')}
        >
          <Switch
            id="ui-problems-first"
            checked={problemsFirst}
            onCheckedChange={setProblemsFirst}
          />
        </SettingRow>
        <SettingRow label={t('settings.ui.uptime')} description={t('settings.ui.uptimeHint')}>
          <Segmented
            label={t('settings.ui.uptime')}
            value={uptimeRange}
            onChange={setUptimeRange}
            options={UPTIME_RANGES.map((range) => ({
              value: range,
              label: t(`uptime.range.${range}`),
            }))}
          />
        </SettingRow>
      </SettingsGroup>
    </div>
  );
}

/** The installation's home pages, and whether the getting-started list is shown. */
export function InstallationPages({ onChanged }: { onChanged?: () => void | Promise<void> }) {
  return (
    <div className="flex flex-col gap-8">
      <OnboardingSettings />
      <PagesSettings onChanged={onChanged} />
    </div>
  );
}

import { Switch } from '@homora/ui/switch';
import { SettingRow, SettingsGroup } from '@/components/setting-row';
import { useShortcutsPreference } from '@/hooks/use-shortcuts-preference';
import { t } from '@/i18n/index';
import { SearchSettingsGroup } from '../search-settings-group';
import { TopBarSettingsGroup } from './top-bar-settings-group';

/** Top bar, command palette search and keyboard shortcuts. */
export function TopBarSettings() {
  const [shortcuts, setShortcuts] = useShortcutsPreference();
  return (
    <div className="flex flex-col gap-8">
      <SettingsGroup id="ui-keyboard" title={t('settings.ui.keyboardSection')}>
        <SettingRow
          htmlFor="ui-shortcuts"
          label={t('settings.ui.shortcuts')}
          description={t('settings.ui.shortcutsHint')}
        >
          <Switch id="ui-shortcuts" checked={shortcuts} onCheckedChange={setShortcuts} />
        </SettingRow>
      </SettingsGroup>

      <SearchSettingsGroup />

      <TopBarSettingsGroup />
    </div>
  );
}

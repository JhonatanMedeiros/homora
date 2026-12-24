import { Link } from 'react-router';
import { FormSelect, FormSelectOption } from '@/components/form-select';
import { SettingRow, SettingsGroup } from '@/components/setting-row';
import { locales, t, useI18n } from '@/i18n/index';
import { HomeViewSettings } from '../pages';
import { settingsPath } from '../sections';
import { DateTimeSettingsGroup } from './date-time-settings-group';
import { InterfaceStyleSettings } from './interface-style-settings';
import { TopBarSettings } from './top-bar-settings';

/** Theme, language, dates, home layout and the top bar. Saved in this browser only. */
export function BrowserPreferences() {
  const { locale, setLocale } = useI18n();
  return (
    <div className="flex flex-col gap-8">
      <p className="text-sm text-muted-foreground">
        {t('settings.scope.browser')}{' '}
        <Link to={settingsPath('visual')} className="underline underline-offset-4">
          {t('settings.see.shared')}
        </Link>
      </p>
      <SettingsGroup
        id="ui-appearance"
        title={t('settings.ui.appearance')}
        hint={t('settings.ui.browserShort')}
      >
        <InterfaceStyleSettings />
        <SettingRow
          htmlFor="ui-language"
          label={t('settings.ui.language')}
          description={t('settings.ui.languageHint')}
        >
          <FormSelect
            id="ui-language"
            aria-label={t('settings.ui.language')}
            className="sm:w-56"
            value={locale}
            onChange={(event) => {
              const next = locales.find((item) => item.id === event.target.value);
              if (next) setLocale(next.id);
            }}
          >
            {locales.map((item) => (
              <FormSelectOption key={item.id} value={item.id} lang={item.id}>
                {item.label}
              </FormSelectOption>
            ))}
          </FormSelect>
        </SettingRow>
      </SettingsGroup>
      <DateTimeSettingsGroup />
      <HomeViewSettings />
      <TopBarSettings />
    </div>
  );
}

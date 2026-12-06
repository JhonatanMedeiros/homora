import { useState } from 'react';
import { Input } from '@homora/ui/input';
import { Switch } from '@homora/ui/switch';
import { FormSelect, FormSelectOption } from '@/components/form-select';
import { SettingRow, SettingsGroup } from '@/components/setting-row';
import {
  AI_DESTINATIONS,
  isAiDestination,
  useAiSearchPreferences,
} from '@/hooks/use-ai-search-preferences';
import { useWebSearchPreferences } from '@/hooks/use-web-search-preferences';
import { t, type MessageKey } from '@/i18n';
import {
  CUSTOM_ENGINE,
  SEARCH_ENGINES,
  isEngineChoice,
  type TemplateProblem,
} from '@/lib/web-search';

const PROBLEM_MESSAGE: Record<TemplateProblem, MessageKey> = {
  placeholder: 'settings.ui.webSearchErrorPlaceholder',
  protocol: 'settings.ui.webSearchErrorProtocol',
  invalid: 'settings.ui.webSearchErrorInvalid',
};

/** Web search from the command palette, and the AI assistant it can hand a question to. */
export function SearchSettingsGroup() {
  const search = useWebSearchPreferences();
  const ai = useAiSearchPreferences();
  const [customDraft, setCustomDraft] = useState(search.customUrl);
  const [customProblem, setCustomProblem] = useState<TemplateProblem | null>(null);
  return (
    <SettingsGroup id="ui-search" title={t('settings.ui.searchSection')}>
      <SettingRow
        htmlFor="ui-web-search"
        label={t('settings.ui.webSearch')}
        description={t('settings.ui.webSearchHint')}
      >
        <Switch id="ui-web-search" checked={search.enabled} onCheckedChange={search.setEnabled} />
      </SettingRow>
      {search.enabled && (
        <>
          <SettingRow htmlFor="ui-web-search-engine" label={t('settings.ui.webSearchEngine')}>
            <FormSelect
              id="ui-web-search-engine"
              aria-label={t('settings.ui.webSearchEngine')}
              className="sm:w-56"
              value={search.engine}
              onChange={(event) => {
                if (isEngineChoice(event.target.value)) search.setEngine(event.target.value);
              }}
            >
              {SEARCH_ENGINES.map((engine) => (
                <FormSelectOption key={engine.id} value={engine.id}>
                  {engine.label}
                </FormSelectOption>
              ))}
              <FormSelectOption value={CUSTOM_ENGINE}>
                {t('settings.ui.webSearchCustom')}
              </FormSelectOption>
            </FormSelect>
          </SettingRow>
          {search.engine === CUSTOM_ENGINE && (
            <SettingRow
              htmlFor="ui-web-search-url"
              label={t('settings.ui.webSearchUrl')}
              description={
                customProblem ? undefined : (
                  <span id="ui-web-search-url-hint">
                    {search.template
                      ? t('settings.ui.webSearchUrlHint')
                      : t('settings.ui.webSearchUnusable')}
                  </span>
                )
              }
            >
              <div className="flex w-full flex-col gap-1 sm:w-80">
                <Input
                  id="ui-web-search-url"
                  type="url"
                  inputMode="url"
                  autoComplete="off"
                  spellCheck={false}
                  placeholder={t('settings.ui.webSearchUrlPlaceholder')}
                  value={customDraft}
                  aria-invalid={customProblem ? true : undefined}
                  aria-describedby="ui-web-search-url-error"
                  onChange={(event) => {
                    setCustomDraft(event.target.value);
                    setCustomProblem(search.setCustomUrl(event.target.value.trim()));
                  }}
                />
                <p
                  id="ui-web-search-url-error"
                  role="alert"
                  className="text-sm text-destructive empty:hidden"
                >
                  {customProblem && t(PROBLEM_MESSAGE[customProblem])}
                </p>
              </div>
            </SettingRow>
          )}
        </>
      )}
      <SettingRow
        htmlFor="ui-ai-search"
        label={t('settings.ui.aiSearch')}
        description={t('settings.ui.aiSearchHint')}
      >
        <Switch id="ui-ai-search" checked={ai.enabled} onCheckedChange={ai.setEnabled} />
      </SettingRow>
      {ai.enabled && (
        <SettingRow htmlFor="ui-ai-destination" label={t('settings.ui.aiDestination')}>
          <FormSelect
            id="ui-ai-destination"
            aria-label={t('settings.ui.aiDestination')}
            className="sm:w-56"
            value={ai.destination}
            onChange={(event) => {
              if (isAiDestination(event.target.value)) ai.setDestination(event.target.value);
            }}
          >
            {AI_DESTINATIONS.map((item) => (
              <FormSelectOption key={item.id} value={item.id}>
                {item.label}
              </FormSelectOption>
            ))}
          </FormSelect>
        </SettingRow>
      )}
    </SettingsGroup>
  );
}

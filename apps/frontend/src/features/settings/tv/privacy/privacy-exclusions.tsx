import type { TvPrivacy } from '@/features/workspace/tv/profiles/index';
import type { Catalog } from '@/features/workspace/tv/profiles/index';
import { t } from '@/i18n/index';
import { AliasList } from '../profiles/index';
import { Toggle } from '../playback/index';
import { RefChecklist } from '../ref-checklist';

/** Pages allowed, groups and services left out, and other names for some. */
export function PrivacyExclusions({
  value,
  catalog,
  onChange,
}: {
  value: TvPrivacy;
  catalog: Catalog;
  onChange: (change: Partial<TvPrivacy>) => void;
}) {
  return (
    <>
      <Toggle
        id="tv-limit-pages"
        label={t('tvSetup.privacy.limitPages')}
        checked={value.pages !== null}
        onChange={(on) => onChange({ pages: on ? catalog.page : null })}
      />
      {value.pages !== null && (
        <RefChecklist
          legend={t('tvSetup.privacy.pages')}
          options={catalog.page}
          selected={value.pages}
          onChange={(pages) => onChange({ pages })}
        />
      )}
      <RefChecklist
        legend={t('tvSetup.privacy.excludedGroups')}
        options={catalog.group}
        selected={value.excludedGroups}
        onChange={(excludedGroups) => onChange({ excludedGroups })}
      />
      <RefChecklist
        legend={t('tvSetup.privacy.excludedMonitors')}
        options={catalog.monitor}
        selected={value.excludedMonitors}
        onChange={(excludedMonitors) => onChange({ excludedMonitors })}
      />
      <AliasList
        services={catalog.monitor}
        value={value.aliases}
        onChange={(aliases) => onChange({ aliases })}
      />
    </>
  );
}

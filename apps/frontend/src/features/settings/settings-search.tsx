import { useId, useState } from 'react';
import { Search } from 'lucide-react';
import { Link } from 'react-router';
import { Input } from '@homora/ui/input';
import { t, type MessageKey } from '@/i18n';
import { accountPath, settingsPath } from './sections';

/** Settings worth finding by name, and the screen that holds each one. */
const see = accountPath('see');
const entries: { to: string; place: MessageKey; label: MessageKey }[] = [
  { to: see, place: 'account.section.see', label: 'settings.ui.theme' },
  { to: see, place: 'account.section.see', label: 'settings.ui.style' },
  { to: see, place: 'account.section.see', label: 'settings.ui.motion' },
  { to: see, place: 'account.section.see', label: 'settings.ui.language' },
  { to: settingsPath('visual'), place: 'settings.section.visual', label: 'appearance.accent' },
  { to: settingsPath('visual'), place: 'settings.section.visual', label: 'appearance.background' },
  { to: settingsPath('visual'), place: 'settings.section.visual', label: 'appearance.image' },
  { to: settingsPath('visual'), place: 'settings.section.visual', label: 'appearance.cardOpacity' },
  { to: settingsPath('visual'), place: 'settings.section.visual', label: 'appearance.blur' },
  { to: settingsPath('visual'), place: 'settings.section.visual', label: 'css.title' },
  { to: see, place: 'account.section.see', label: 'settings.ui.dateTime' },
  { to: see, place: 'account.section.see', label: 'settings.ui.dateOrder' },
  { to: see, place: 'account.section.see', label: 'settings.ui.hours' },
  { to: see, place: 'account.section.see', label: 'settings.ui.timeZone' },
  { to: see, place: 'account.section.see', label: 'settings.ui.layout' },
  { to: see, place: 'account.section.see', label: 'settings.ui.descriptions' },
  { to: see, place: 'account.section.see', label: 'settings.ui.uptime' },
  { to: settingsPath('pages'), place: 'settings.section.pages', label: 'pages.title' },
  { to: see, place: 'account.section.see', label: 'settings.topBar' },
  { to: see, place: 'account.section.see', label: 'settings.ui.seconds' },
  { to: see, place: 'account.section.see', label: 'settings.ui.clockTimeZone' },
  { to: see, place: 'account.section.see', label: 'settings.ui.webSearch' },
  { to: see, place: 'account.section.see', label: 'settings.ui.shortcuts' },
  { to: settingsPath('alerts'), place: 'settings.section.alerts', label: 'notifications.webhooks' },
  { to: settingsPath('alerts'), place: 'settings.section.alerts', label: 'notifications.telegram' },
  {
    to: settingsPath('alerts'),
    place: 'settings.section.alerts',
    label: 'settings.monitoring.allowPrivate',
  },
  { to: settingsPath('alerts'), place: 'settings.section.alerts', label: 'settings.trust.title' },
  { to: settingsPath('devices'), place: 'settings.section.devices', label: 'devices.title' },
  {
    to: settingsPath('public'),
    place: 'settings.section.public',
    label: 'settings.section.public',
  },
  { to: settingsPath('privacy'), place: 'settings.section.privacy', label: 'privacy.errors' },
  {
    to: settingsPath('backup'),
    place: 'settings.section.backup',
    label: 'settings.section.backup',
  },
];

const fold = (value: string) =>
  value
    .normalize('NFD')
    .replaceAll(/\p{Diacritic}/gu, '')
    .toLowerCase();

/** Type a few letters, jump to the screen that has the setting. */
export function SettingsSearch() {
  const [query, setQuery] = useState('');
  const listId = useId();
  const needle = fold(query.trim());
  const results = needle
    ? entries.filter((entry) => fold(t(entry.label)).includes(needle)).slice(0, 8)
    : [];
  return (
    <div className="relative w-full sm:w-64">
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
      />
      <Input
        type="search"
        aria-label={t('settings.search')}
        aria-controls={needle ? listId : undefined}
        placeholder={t('settings.search')}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        className="pl-9"
      />
      {needle && (
        <ul
          id={listId}
          className="absolute top-full right-0 left-0 z-20 mt-1 overflow-hidden rounded-md border bg-popover text-popover-foreground shadow-md"
        >
          {results.length === 0 ? (
            <li className="px-3 py-2 text-sm text-muted-foreground">{t('settings.searchEmpty')}</li>
          ) : (
            results.map((entry) => (
              <li key={entry.label}>
                <Link
                  to={entry.to}
                  onClick={() => setQuery('')}
                  className="flex min-h-11 items-center justify-between gap-3 px-3 text-sm hover:bg-accent"
                >
                  <span>{t(entry.label)}</span>
                  <span className="text-xs text-muted-foreground">{t(entry.place)}</span>
                </Link>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}

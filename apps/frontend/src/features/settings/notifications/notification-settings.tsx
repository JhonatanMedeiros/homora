import { Label } from '@homora/ui/label';
import { useState } from 'react';
import { Input } from '@homora/ui/input';
import { Alert, AlertDescription } from '@homora/ui/alert';
import { t } from '@/i18n/index';
import { SectionSkeleton } from '@/components/skeletons';
import { SmtpSettings } from './smtp-settings';
import { useNotificationSettings } from './use-notification-settings';

import { CHANNEL_GROUPS } from './notification-channel-groups';
import { ChannelGroups } from './notification-channel-groups-list';
export function NotificationSettings() {
  const [search, setSearch] = useState('');
  const settings = useNotificationSettings();
  const { channels, openType, message } = settings;
  return (
    <section aria-labelledby="notifications-title" className="flex flex-col gap-8">
      <div>
        <h2 id="notifications-title" tabIndex={-1} className="text-xl">
          {t('notifications.title')}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">{t('notifications.hint')}</p>
      </div>
      {message && (
        <div role="status">
          <Alert variant={message.error ? 'destructive' : 'default'}>
            <AlertDescription>{message.text}</AlertDescription>
          </Alert>
        </div>
      )}
      {!channels && !message?.error && <SectionSkeleton label={t('notifications.loading')} />}
      {channels && channels.length > 0 && (
        <div className="flex flex-col gap-2">
          <Label htmlFor="notification-search" className="text-sm font-medium">
            {t('notifications.search')}
          </Label>
          <Input
            id="notification-search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t('notifications.searchHint')}
            disabled={openType !== null}
          />
        </div>
      )}
      {channels &&
        search.trim() &&
        !channels.some((channel) => {
          const group = CHANNEL_GROUPS.find((item) => item.type === channel.type);
          return `${channel.name} ${group ? t(group.title) : channel.type}`
            .toLocaleLowerCase()
            .includes(search.trim().toLocaleLowerCase());
        }) && (
          <p role="status" className="text-sm text-muted-foreground">
            {t('notifications.noSearchResults')}
          </p>
        )}
      {channels && <ChannelGroups settings={settings} channels={channels} search={search} />}
      <SmtpSettings />
    </section>
  );
}

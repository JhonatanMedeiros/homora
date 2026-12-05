import { useState } from 'react';
import { Plus } from 'lucide-react';
import { Input } from '@homora/ui/input';
import { SectionTitle } from '@/components/section-title';
import { Alert, AlertDescription } from '@homora/ui/alert';
import { Button } from '@homora/ui/button';
import { t } from '@/i18n';
import { SectionSkeleton } from '@/components/skeletons';
import { SmtpSettings } from './smtp-settings';
import { useNotificationSettings } from './use-notification-settings';

import { CHANNEL_GROUPS } from './notification-channel-groups';
import { ChannelRows } from './notification-channel-rows';
import { ChannelForm } from './notification-channel-form';
export function NotificationSettings() {
  const [search, setSearch] = useState('');
  const settings = useNotificationSettings();
  const { channels, openType, busy, message, add } = settings;
  return (
    <section aria-labelledby="notifications-title" className="flex flex-col gap-8">
      <div>
        <h2 id="notifications-title" className="text-xl">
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
          <label htmlFor="notification-search" className="text-sm font-medium">
            {t('notifications.search')}
          </label>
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
      {channels &&
        CHANNEL_GROUPS.map((group) => {
          const allItems = channels.filter((channel) => channel.type === group.type);
          const query = search.trim().toLocaleLowerCase();
          const items = allItems.filter((channel) =>
            `${channel.name} ${t(group.title)}`.toLocaleLowerCase().includes(query),
          );
          const active = openType === group.type;
          if (query && items.length === 0 && !active) return null;
          return (
            <section
              key={group.type}
              aria-labelledby={`notifications-${group.type}-title`}
              className="flex flex-col gap-4"
            >
              <div className="flex flex-col gap-1">
                <SectionTitle
                  id={`notifications-${group.type}-title`}
                  count={allItems.length}
                  actions={
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={busy || openType !== null}
                      onClick={() => add(group.type)}
                    >
                      <Plus data-icon="inline-start" />
                      {t(group.add)}
                    </Button>
                  }
                >
                  {t(group.title)}
                </SectionTitle>
                <p className="text-sm text-muted-foreground">{t(group.hint)}</p>
              </div>
              {items.length === 0 && !active && (
                <p className="text-sm text-muted-foreground">{t(group.empty)}</p>
              )}
              <ChannelRows settings={settings} group={group} items={items} />
              {active && <ChannelForm settings={settings} group={group} />}
            </section>
          );
        })}
      <SmtpSettings />
    </section>
  );
}

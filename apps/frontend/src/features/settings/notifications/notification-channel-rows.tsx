import { Button } from '@homora/ui/button';
import { t, formatDateTime } from '@/i18n/index';
import { notificationErrorMessage, useNotificationSettings } from './use-notification-settings';

import type { ChannelGroup } from './notification-channel-groups';

type NotificationSettingsState = ReturnType<typeof useNotificationSettings>;

type ChannelRowsProps = {
  settings: NotificationSettingsState;
  group: ChannelGroup;
  items: NonNullable<NotificationSettingsState['channels']>;
};

type Channel = ChannelRowsProps['items'][number];

/** Edit, test and delete for one saved channel. */
function ChannelActions({
  settings,
  channel,
}: {
  settings: NotificationSettingsState;
  channel: Channel;
}) {
  const { openType, busy, edit, action } = settings;
  return (
    <div className="flex flex-wrap gap-2">
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={busy || openType !== null}
        onClick={() => edit(channel)}
      >
        {t('notifications.edit')}
      </Button>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={busy}
        onClick={() => void action(channel, 'test')}
      >
        {t('notifications.test')}
      </Button>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={busy}
        onClick={() => void action(channel, 'delete')}
      >
        {t('notifications.delete')}
      </Button>
    </div>
  );
}

/** The saved channels of one kind, each with its state and actions. */
export function ChannelRows({ settings, group, items }: ChannelRowsProps) {
  return items.map((channel) => (
    <div
      key={channel.id}
      className="flex flex-col gap-3 rounded-lg border p-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-start gap-3">
          <group.icon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          <div>
            <h3 className="font-medium">{channel.name}</h3>
            {!channel.enabled && (
              <p className="text-sm text-muted-foreground">{t('notifications.disabled')}</p>
            )}
          </div>
        </div>
        {channel.lastSentAt && (
          <p className="text-sm">
            {t('notifications.lastSent', { date: formatDateTime(channel.lastSentAt) })}
          </p>
        )}
        {channel.lastError && (
          <p className="text-sm">
            {t('notifications.failed', {
              error: notificationErrorMessage(channel.lastError),
            })}{' '}
            · {t('notifications.failures', { count: channel.failures })}
          </p>
        )}
      </div>
      <ChannelActions settings={settings} channel={channel} />
    </div>
  ));
}

import { Plus } from 'lucide-react';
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
      <SmtpSettings />
      {message && (
        <div role="status">
          <Alert variant={message.error ? 'destructive' : 'default'}>
            <AlertDescription>{message.text}</AlertDescription>
          </Alert>
        </div>
      )}
      {!channels && !message?.error && <SectionSkeleton label={t('notifications.loading')} />}
      {channels &&
        CHANNEL_GROUPS.map((group) => {
          const items = channels.filter((channel) => channel.type === group.type);
          const active = openType === group.type;
          return (
            <section
              key={group.type}
              aria-labelledby={`notifications-${group.type}-title`}
              className="flex flex-col gap-4"
            >
              <div className="flex flex-col gap-1">
                <SectionTitle
                  id={`notifications-${group.type}-title`}
                  count={items.length}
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
    </section>
  );
}

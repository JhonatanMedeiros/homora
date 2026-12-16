import { Plus } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { SectionTitle } from '@/components/section-title';
import { t } from '@/i18n/index';
import { CHANNEL_GROUPS } from './notification-channel-groups';
import { ChannelForm } from './notification-channel-form';
import { ChannelRows } from './notification-channel-rows';
import type { useNotificationSettings } from './use-notification-settings';

type Settings = ReturnType<typeof useNotificationSettings>;

/** One section per kind of channel, filtered by what was typed in the search. */
export function ChannelGroups({
  settings,
  channels,
  search,
}: {
  settings: Settings;
  channels: NonNullable<Settings['channels']>;
  search: string;
}) {
  const { openType, busy, add } = settings;
  return (
    <>
      {CHANNEL_GROUPS.map((group) => {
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
    </>
  );
}

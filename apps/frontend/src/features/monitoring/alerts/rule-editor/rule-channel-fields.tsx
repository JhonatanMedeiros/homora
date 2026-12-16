import type { NotificationChannel } from '@homora/contracts';
import { Checkbox } from '@homora/ui/checkbox';
import { Field, FieldGroup, FieldLabel, FieldLegend, FieldSet } from '@homora/ui/field';
import { t } from '@/i18n/index';

function ChannelOption({
  id,
  channel,
  selected,
  onChange,
}: {
  id: string;
  channel: { id: number; label: string };
  selected: number[];
  onChange: (ids: number[]) => void;
}) {
  return (
    <Field orientation="horizontal" className="w-fit">
      <FieldLabel className="items-center pointer-coarse:min-h-11" htmlFor={`${id}-${channel.id}`}>
        <Checkbox
          id={`${id}-${channel.id}`}
          checked={selected.includes(channel.id)}
          disabled={selected.length >= 100 && !selected.includes(channel.id)}
          onCheckedChange={(checked) =>
            onChange(
              checked === true
                ? [...selected, channel.id]
                : selected.filter((item) => item !== channel.id),
            )
          }
        />
        <span>{channel.label}</span>
      </FieldLabel>
    </Field>
  );
}

export function RuleChannelFields({
  id,
  channels,
  selected,
  onChange,
}: {
  id: string;
  channels: NotificationChannel[];
  selected: number[];
  onChange: (ids: number[]) => void;
}) {
  const known = new Set(channels.map((channel) => channel.id));
  const options = [
    ...channels.map((channel) => ({
      id: channel.id,
      label: channel.enabled
        ? channel.name
        : t('alertRules.channelDisabled', { name: channel.name }),
    })),
    ...selected
      .filter((channelId) => !known.has(channelId))
      .map((channelId) => ({
        id: channelId,
        label: t('alertRules.missingReference', { id: channelId }),
      })),
  ];
  return (
    <FieldSet className="gap-2">
      <FieldLegend variant="label">{t('alertRules.channels')}</FieldLegend>
      {options.length === 0 && (
        <p className="text-sm text-muted-foreground">{t('alertRules.noChannels')}</p>
      )}
      <FieldGroup data-slot="checkbox-group" className="max-h-60 overflow-y-auto">
        {options.map((channel) => (
          <ChannelOption
            key={channel.id}
            id={id}
            channel={channel}
            selected={selected}
            onChange={onChange}
          />
        ))}
      </FieldGroup>
    </FieldSet>
  );
}

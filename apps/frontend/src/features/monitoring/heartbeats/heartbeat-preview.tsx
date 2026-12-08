import { getLocale, t } from '@/i18n';
import type { HeartbeatFormValues } from './use-heartbeat-form-values';

type Preview = { scheduledAt: number; deadline: number }[];
export function HeartbeatPreview({
  preview,
  values,
}: {
  preview: Preview;
  values: HeartbeatFormValues;
}) {
  if (preview.length === 0) return null;
  const format = (at: number) =>
    new Intl.DateTimeFormat(getLocale(), {
      timeZone: values.kind === 'interval' ? undefined : values.timezone,
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZoneName: 'short',
    }).format(at);
  return (
    <div>
      <p className="font-medium">{t('heartbeat.previewTitle')}</p>
      <ul className="mt-2 flex flex-col gap-1 text-sm">
        {preview.map((item) => (
          <li key={item.scheduledAt}>
            {format(item.scheduledAt)} · {t('heartbeat.deadline', { date: format(item.deadline) })}
          </li>
        ))}
      </ul>
    </div>
  );
}

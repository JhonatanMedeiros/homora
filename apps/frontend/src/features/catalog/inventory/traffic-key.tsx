import { t } from '@/i18n';

/** Which color is received and which is sent, wherever the two are drawn apart. */
export function TrafficKey() {
  return (
    <ul
      aria-hidden="true"
      className="m-0 flex list-none flex-wrap justify-end gap-x-4 gap-y-1 p-0 text-xs text-muted-foreground"
    >
      <li className="flex items-center gap-1.5">
        <span className="size-2.5 rounded-xs bg-accent-text" />
        {t('nettraffic.received')}
      </li>
      <li className="flex items-center gap-1.5">
        <span className="size-2.5 rounded-xs bg-info" />
        {t('nettraffic.sent')}
      </li>
    </ul>
  );
}

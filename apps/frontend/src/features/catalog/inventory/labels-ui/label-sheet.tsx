import { QrCode } from '@/components/qr-code';
import { t } from '@/i18n/index';
import { labelAddress } from '../paths';

/** What goes on paper: always dark on white, whatever the theme. */
export function LabelSheet({
  items,
  origin,
}: {
  items: readonly { uid: string; name: string }[];
  origin: string;
}) {
  return (
    <ul
      data-print-area
      aria-label={t('inventory.labels.sheet')}
      className="flex flex-wrap gap-3 bg-white text-black"
    >
      {items.map((item) => (
        <li
          key={item.uid}
          className="flex w-40 break-inside-avoid flex-col items-center gap-1 rounded-md border border-black p-2"
        >
          <QrCode
            value={labelAddress(origin, item.uid)}
            label={t('inventory.labels.code', { name: item.name })}
            className="size-32"
          />
          <span className="w-full text-center text-sm font-medium break-words">{item.name}</span>
        </li>
      ))}
    </ul>
  );
}

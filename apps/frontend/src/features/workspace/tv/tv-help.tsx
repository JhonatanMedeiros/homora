import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@homora/ui/dialog';
import { Kbd } from '@homora/ui/kbd';
import { t, type MessageKey } from '@/i18n';

const KEYS: { keys: string[]; label: MessageKey }[] = [
  { keys: ['←', '→'], label: 'tv.help.previousNext' },
  { keys: ['Space'], label: 'tv.help.pause' },
  { keys: ['1–9'], label: 'tv.help.jump' },
  { keys: ['F'], label: 'tv.help.fullscreen' },
  { keys: ['S'], label: 'tv.help.settings' },
  { keys: ['?'], label: 'tv.help.help' },
  { keys: ['Esc'], label: 'tv.help.escape' },
];

export function TvHelp({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('tv.help')}</DialogTitle>
          <DialogDescription>{t('tv.help.description')}</DialogDescription>
        </DialogHeader>
        <dl className="flex flex-col gap-2">
          {KEYS.map((item) => (
            <div key={item.label} className="flex items-center justify-between gap-4 text-sm">
              <dt>{t(item.label)}</dt>
              <dd className="flex gap-1">
                {item.keys.map((key) => (
                  <Kbd key={key}>{key === 'Space' ? t('tv.help.spaceKey') : key}</Kbd>
                ))}
              </dd>
            </div>
          ))}
        </dl>
      </DialogContent>
    </Dialog>
  );
}

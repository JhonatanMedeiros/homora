import { Kbd, KbdGroup } from '@homora/ui/kbd';
import { t } from '@/i18n/index';

/** The keys that move through the queue and decide the selected proposal. */
export function ReviewShortcutHint() {
  return (
    <KbdGroup className="max-lg:hidden flex-wrap gap-x-4 gap-y-1 px-1 text-xs text-muted-foreground">
      <span className="inline-flex items-center gap-1.5">
        <Kbd>J</Kbd>
        <Kbd>K</Kbd>
        {t('proposal.shortcut.navigate')}
      </span>
      <span className="inline-flex items-center gap-1.5">
        <Kbd>A</Kbd>
        {t('proposal.shortcut.approve')}
      </span>
      <span className="inline-flex items-center gap-1.5">
        <Kbd>R</Kbd>
        {t('proposal.shortcut.reject')}
      </span>
    </KbdGroup>
  );
}

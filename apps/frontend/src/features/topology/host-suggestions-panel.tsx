import type { Service } from '@homora/shared';
import { Sheet, SheetContent } from '@homora/ui/sheet';
import { useIsMobile } from '@/hooks/use-mobile';
import { cn } from '@homora/ui/lib/utils';
import { SuggestionsBody } from './host-suggestions-body';

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  services: Service[];
  /** Called after a link or unlink so Home reloads the cards. */
  onChanged: () => void;
  /** Opens the service form, where the host can be chosen by hand. */
  onChooseManually: (service: Service) => void;
};

/**
 * Evidence-based suggestions. Nothing is applied without an explicit action, accepting only
 * writes Homora's link (never the external system), and every action can be undone. A suggestion that has no
 * independent evidence only offers manual linking.
 */
export function HostSuggestionsPanel({ open, onOpenChange, ...rest }: Props) {
  const mobile = useIsMobile();
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        data-homora="host-suggestions"
        side={mobile ? 'bottom' : 'right'}
        className={cn('gap-0', mobile ? 'h-dvh max-h-dvh rounded-none' : 'sm:max-w-lg')}
      >
        {/* Mounted only while open, so every opening starts with fresh state and a fresh read. */}
        <SuggestionsBody {...rest} />
      </SheetContent>
    </Sheet>
  );
}

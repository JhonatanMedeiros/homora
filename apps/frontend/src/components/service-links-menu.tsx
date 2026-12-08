import { useState } from 'react';
import { ChevronDown, Link2 } from 'lucide-react';
import type { Service } from '@homora/shared';
import { Button } from '@homora/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@homora/ui/popover';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@homora/ui/sheet';
import { useIsMobile } from '@/hooks/use-mobile';
import { cn } from '@homora/ui/lib/utils';
import { t } from '@/i18n';
import { targetWord } from './link-open-target';
import { AddressList } from './service-address-list';

type Props = {
  service: Service;
  /** `button` shows the word and a chevron; `icon` only the icon and the count. */
  variant?: 'button' | 'icon';
  align?: 'start' | 'end';
  side?: 'top' | 'bottom';
  className?: string;
};

/**
 * "Links" button of a card: the extra addresses of a service in a popover, or a bottom sheet on a
 * phone. Renders nothing for a service without extra addresses, so such cards look as before. Place
 * it above the card's stretched link (`relative z-10`).
 */
export function ServiceLinksMenu({
  service,
  variant = 'button',
  align = 'end',
  side = 'bottom',
  className,
}: Props) {
  const [open, setOpen] = useState(false);
  const mobile = useIsMobile();
  const count = (service.links?.length ?? 0) + 1;
  if (!service.links?.length) return null;
  const label = t('links.buttonLabel', { name: service.name, count });
  const trigger = (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className={cn('gap-1.5', className)}
      aria-label={label}
      aria-haspopup="dialog"
      aria-expanded={open}
      data-service-links={service.id}
      onClick={mobile ? () => setOpen(true) : undefined}
    >
      <Link2 aria-hidden="true" />
      {variant === 'button' && <span>{t('links.button')}</span>}
      <span className="font-mono text-xs text-muted-foreground">{count}</span>
      {variant === 'button' && (
        <ChevronDown
          aria-hidden="true"
          className={cn('size-3 transition-transform', open && 'rotate-180')}
        />
      )}
    </Button>
  );
  const body = <AddressList service={service} onOpen={() => setOpen(false)} />;

  if (mobile)
    return (
      <>
        {trigger}
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetContent
            side="bottom"
            className="gap-2 rounded-t-2xl p-0 pb-[max(1rem,env(safe-area-inset-bottom))]"
          >
            <SheetHeader className="p-4 pb-0">
              <SheetTitle>{service.name}</SheetTitle>
              <SheetDescription>
                {t('links.serviceOpens', { where: targetWord(service.openTarget ?? 'new-tab') })}
              </SheetDescription>
            </SheetHeader>
            <div className="max-h-[60dvh] overflow-y-auto px-2 pb-2">{body}</div>
          </SheetContent>
        </Sheet>
      </>
    );

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent align={align} side={side} className="w-96 max-w-[90vw] p-1.5">
        <div className="max-h-80 overflow-y-auto">{body}</div>
        <p className="px-2 pt-1.5 pb-1 text-xs text-muted-foreground">
          {t('links.serviceOpens', { where: targetWord(service.openTarget ?? 'new-tab') })}
        </p>
      </PopoverContent>
    </Popover>
  );
}

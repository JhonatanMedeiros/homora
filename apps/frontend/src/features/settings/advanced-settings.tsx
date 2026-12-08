import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { useLocation } from 'react-router';
import { Button } from '@homora/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@homora/ui/collapsible';
import { t } from '@/i18n';
import { CustomCssSettings } from './custom-css-settings';

/** Rarely changed settings, folded away. Opens by itself when sent here to fix broken custom CSS. */
export function AdvancedSettings() {
  const state: unknown = useLocation().state;
  const [open, setOpen] = useState(
    Boolean(state && typeof state === 'object' && 'advanced' in state && state.advanced),
  );
  return (
    <Collapsible open={open} onOpenChange={setOpen} className="flex flex-col gap-3">
      <CollapsibleTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className="h-auto justify-between px-4 py-3 text-left whitespace-normal"
        >
          <span className="flex min-w-0 flex-col items-start gap-0.5">
            <span className="font-medium">{t('css.title')}</span>
            <span className="text-sm font-normal text-muted-foreground">
              {t('settings.ui.advancedHint')}
            </span>
          </span>
          <ChevronDown
            aria-hidden="true"
            className={
              open ? 'size-4 rotate-180 transition-transform' : 'size-4 transition-transform'
            }
          />
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <CustomCssSettings />
      </CollapsibleContent>
    </Collapsible>
  );
}

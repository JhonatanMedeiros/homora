import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { Appearance, BackgroundImage } from '@homora/shared';
import { Button } from '@homora/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@homora/ui/collapsible';
import { t } from '@/i18n';
import { isPlaygroundMode } from '@/lib/runtime-mode';
import { BackgroundImageControls } from './background-image-controls';
import { BackgroundImageRow } from './background-image-row';
import { CardAppearanceRows } from './card-appearance-rows';

export function AppearanceAdvancedSettings({
  phone,
  saved,
  draft,
  busy,
  imageBusy,
  onSend,
  onRemoveImage,
  onChange,
  onChangeImage,
}: {
  phone: boolean;
  saved: Appearance;
  draft: Appearance;
  busy: boolean;
  imageBusy: boolean;
  onSend: (file: File) => void;
  onRemoveImage: () => void;
  onChange: (change: Partial<Appearance>) => void;
  onChangeImage: (change: Partial<BackgroundImage>) => void;
}) {
  const [open, setOpen] = useState(false);

  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <CollapsibleTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          className="flex h-auto w-full justify-between p-4 text-left whitespace-normal"
        >
          <span className="flex min-w-0 flex-col gap-1">
            <span className="text-sm font-medium">{t('settings.ui.advanced')}</span>
            <span className="text-sm font-normal text-muted-foreground">
              {t('appearance.advancedHint')}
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
      <CollapsibleContent className="divide-y divide-border border-t">
        {!isPlaygroundMode() && (
          <BackgroundImageRow
            phone={phone}
            saved={saved}
            busy={busy}
            imageBusy={imageBusy}
            onSend={onSend}
            onRemoveImage={onRemoveImage}
          />
        )}
        {!isPlaygroundMode() && draft.image && (
          <BackgroundImageControls image={draft.image} phone={phone} onChange={onChangeImage} />
        )}
        <CardAppearanceRows draft={draft} onChange={onChange} />
      </CollapsibleContent>
    </Collapsible>
  );
}

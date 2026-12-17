import { Palette } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { Popover, PopoverTrigger, PopoverContent } from '@homora/ui/popover';
import { t } from '@/i18n';
import { icons, tones, scenes, intensities, usePageLook } from '../home-pages/index';

const options = { tone: tones, icon: icons, scene: scenes, intensity: intensities };
export function PageLookMenu({ pageId }: { pageId: number }) {
  const { look, update } = usePageLook(pageId);
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          className="pointer-coarse:size-11"
          aria-label={t('pageLook.title')}
          title={t('pageLook.title')}
        >
          <Palette />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="flex max-h-[min(80dvh,var(--radix-popover-content-available-height))] w-80 max-w-[calc(100vw-2rem)] flex-col gap-4 overflow-y-auto"
        aria-label={t('pageLook.title')}
      >
        <p className="text-sm font-semibold">{t('pageLook.title')}</p>
        <p className="text-xs text-muted-foreground">{t('pageLook.local')}</p>
        {(['tone', 'icon', 'scene', 'intensity'] as const).map((field) => (
          <fieldset key={field} className="min-w-0">
            <legend className="mb-1 text-sm font-medium">{t(`pageLook.${field}`)}</legend>
            <div className="flex flex-wrap gap-1">
              {options[field].map((value) => (
                <Button
                  key={value}
                  size="sm"
                  variant="outline"
                  className="pointer-coarse:min-h-11 aria-pressed:bg-primary/15 aria-pressed:text-accent-text"
                  aria-pressed={look[field] === value}
                  onClick={() => update({ [field]: value, shown: true })}
                >
                  {t(`pageLook.${value}`)}
                </Button>
              ))}
            </div>
          </fieldset>
        ))}
        <Button
          variant="secondary"
          onClick={() =>
            update({ tone: 'auto', icon: 'none', scene: 'auto', intensity: 'normal', shown: true })
          }
        >
          {t('summarygrid.reset')}
        </Button>
      </PopoverContent>
    </Popover>
  );
}

import { useState, type ReactNode } from 'react';
import { cn } from '@homora/ui/lib/utils';
import { t } from '@/i18n';
import { Segmented } from '../segmented';
import { StudioControls } from './studio-controls';
import { StudioPreview } from './studio-preview';
import { StudioTarget } from './studio-target';
import type { Studio } from './use-studio';

/** Controls beside the preview on a wide screen; one at a time, both kept alive, on a narrow one. */
export function StudioBody({ studio, page }: { studio: Studio; page: ReactNode }) {
  const [panel, setPanel] = useState<'controls' | 'preview'>('controls');
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="px-4 pt-3 lg:hidden">
        <Segmented<'controls' | 'preview'>
          label={t('studio.panel')}
          value={panel}
          onChange={setPanel}
          options={[
            { value: 'controls', label: t('studio.panel.controls') },
            { value: 'preview', label: t('studio.panel.preview') },
          ]}
        />
      </div>
      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[minmax(0,32rem)_minmax(0,1fr)]">
        <div className={cn('min-h-0 overflow-y-auto p-4', panel !== 'controls' && 'max-lg:hidden')}>
          <StudioTarget studio={studio} />
          <StudioControls studio={studio} />
        </div>
        <div
          className={cn(
            'min-h-0 overflow-y-auto p-4 lg:border-l',
            panel !== 'preview' && 'max-lg:hidden',
          )}
        >
          <StudioPreview studio={studio} page={page} />
        </div>
      </div>
    </div>
  );
}

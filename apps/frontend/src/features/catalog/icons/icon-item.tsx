import { useState } from 'react';
import { Pencil, Replace, Trash2 } from 'lucide-react';
import type { IconView } from '@homora/shared';
import { Button } from '@homora/ui/button';
import { ServiceIcon } from '@/components/service-icon';
import { t } from '@/i18n';
import { IconRemove } from './icon-remove';
import { IconRename } from './icon-rename';
import { IconReplace } from './icon-replace';
import type { IconLibraryState } from './use-icon-library';

const ACTIONS = [
  ['rename', Pencil, IconRename],
  ['replace', Replace, IconReplace],
  ['remove', Trash2, IconRemove],
] as const;

export function IconItem({ icon, library }: { icon: IconView; library: IconLibraryState }) {
  const [action, setAction] = useState<(typeof ACTIONS)[number][0] | null>(null);
  const Panel = ACTIONS.find(([name]) => name === action)?.[2];
  return (
    <li className="flex flex-col gap-2 rounded-md border p-2">
      <div className="flex items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-md bg-secondary text-lg font-semibold">
          <ServiceIcon icon={`upload:${icon.id}`} name={icon.name} />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-sm font-medium">{icon.name}</span>
          <span className="text-xs text-muted-foreground">
            {t('iconLibrary.uses', { count: icon.uses.length })}
          </span>
        </span>
        {ACTIONS.map(([name, Icon]) => (
          <Button
            key={name}
            type="button"
            variant="ghost"
            size="icon"
            className="pointer-coarse:size-11"
            aria-label={t(`iconLibrary.action.${name}`, { name: icon.name })}
            aria-expanded={action === name}
            onClick={() => {
              library.clearError();
              setAction(action === name ? null : name);
            }}
          >
            <Icon />
          </Button>
        ))}
      </div>
      {Panel && <Panel icon={icon} library={library} onDone={() => setAction(null)} />}
    </li>
  );
}

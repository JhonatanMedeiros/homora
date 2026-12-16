import { ArrowDown, ArrowUp, Copy, Eye, GripVertical, Trash2 } from 'lucide-react';
import type { ComponentProps } from 'react';
import { Button } from '@homora/ui/button';
import { Switch } from '@homora/ui/switch';
import { cn } from '@homora/ui/lib/utils';
import type { TvEntry } from '@/features/workspace/tv/profiles/index';
import { t } from '@/i18n/index';
import { DurationInput } from '../scheduling/index';

export type EntryActions = {
  update: (id: string, change: { enabled?: boolean; seconds?: number | null }) => void;
  move: (id: string, to: number) => void;
  duplicate: (id: string) => void;
  remove: (id: string) => void;
  preview: (id: string) => void;
};

type Props = {
  entry: TvEntry;
  name: string;
  index: number;
  count: number;
  seconds: number;
  /** Why the presentation leaves it out, if it does. */
  problem: string | null;
  previewing: boolean;
  actions: EntryActions;
};

function Action({ label, ...props }: ComponentProps<typeof Button> & { label: string }) {
  return (
    <Button type="button" variant="ghost" size="icon" aria-label={label} title={label} {...props} />
  );
}

/** One screen of the playlist. Dragging is a shortcut; the arrows do the same by keyboard. */
export function EntryRow(props: Props) {
  const { entry, name, index, count, problem, actions } = props;
  return (
    <li
      draggable
      onDragStart={(event) => {
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData('text/plain', entry.id);
      }}
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault();
        actions.move(event.dataTransfer.getData('text/plain'), index);
      }}
      className={cn('flex flex-col gap-2 rounded-lg border p-2', !entry.enabled && 'bg-muted/50')}
    >
      <div className="flex items-center gap-2">
        <GripVertical aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
        <span className="min-w-0 flex-1 truncate font-medium">{name}</span>
        <Switch
          checked={entry.enabled}
          aria-label={t('tvSetup.editor.enabled', { name })}
          onCheckedChange={(enabled) => actions.update(entry.id, { enabled })}
        />
      </div>
      <div className="flex flex-wrap items-center gap-1">
        <DurationInput
          label={t('tvSetup.editor.seconds', { name })}
          value={entry.seconds}
          placeholder={props.seconds}
          onChange={(seconds) => actions.update(entry.id, { seconds })}
        />
        <span className="mr-auto text-sm text-muted-foreground">s</span>
        <Action
          label={t('tvSetup.editor.up', { name })}
          disabled={index === 0}
          onClick={() => actions.move(entry.id, index - 1)}
        >
          <ArrowUp />
        </Action>
        <Action
          label={t('tvSetup.editor.down', { name })}
          disabled={index === count - 1}
          onClick={() => actions.move(entry.id, index + 1)}
        >
          <ArrowDown />
        </Action>
        <Action
          label={t('tvSetup.editor.preview', { name })}
          aria-pressed={props.previewing}
          onClick={() => actions.preview(entry.id)}
        >
          <Eye />
        </Action>
        <Action
          label={t('tvSetup.editor.duplicate', { name })}
          onClick={() => actions.duplicate(entry.id)}
        >
          <Copy />
        </Action>
        <Action
          label={t('tvSetup.editor.remove', { name })}
          onClick={() => actions.remove(entry.id)}
        >
          <Trash2 />
        </Action>
      </div>
      {problem && <p className="text-sm text-warning">{problem}</p>}
    </li>
  );
}

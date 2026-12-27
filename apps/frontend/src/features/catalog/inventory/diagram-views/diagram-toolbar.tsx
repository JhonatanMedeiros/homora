import { Button } from '@homora/ui/button';
import { Maximize, Redo2, Undo2, ZoomIn, ZoomOut, type LucideIcon } from 'lucide-react';
import { t } from '@/i18n/index';

function Tool({
  label,
  icon: Icon,
  disabled,
  onClick,
}: {
  label: string;
  icon: LucideIcon;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
    >
      <Icon />
    </Button>
  );
}

type History = { canUndo: boolean; canRedo: boolean; undo: () => void; redo: () => void };

export function HistoryTools(props: History) {
  return (
    <>
      <Tool
        label={t('inventory.diagrams.undo')}
        icon={Undo2}
        disabled={!props.canUndo}
        onClick={props.undo}
      />
      <Tool
        label={t('inventory.diagrams.redo')}
        icon={Redo2}
        disabled={!props.canRedo}
        onClick={props.redo}
      />
    </>
  );
}

export function DiagramToolbar(
  props: History & {
    zoomIn: () => void;
    zoomOut: () => void;
    fit: () => void;
  },
) {
  return (
    <div role="toolbar" aria-label={t('inventory.diagrams.tools')} className="flex gap-2">
      <HistoryTools {...props} />
      <Tool label={t('inventory.diagrams.zoomIn')} icon={ZoomIn} onClick={props.zoomIn} />
      <Tool label={t('inventory.diagrams.zoomOut')} icon={ZoomOut} onClick={props.zoomOut} />
      <Tool label={t('inventory.diagrams.fit')} icon={Maximize} onClick={props.fit} />
    </div>
  );
}

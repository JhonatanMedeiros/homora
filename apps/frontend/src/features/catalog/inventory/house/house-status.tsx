/** Undo, redo and saving, with what keeps the plan from being saved. */
import { Alert, AlertDescription } from '@homora/ui/alert';
import { t } from '@/i18n';
import { DiagramStatus, HistoryTools } from '../diagram-views/index';
import { firstOverlap } from './house-model';
import type { HouseEditing } from './use-house-editor';

export function HouseStatus({ editor }: { editor: HouseEditing }) {
  const overlap = firstOverlap(editor.floors);
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-start gap-3">
        <div role="toolbar" aria-label={t('inventory.diagrams.tools')} className="flex gap-2">
          <HistoryTools {...editor} />
        </div>
        <DiagramStatus
          editing={editor}
          blocked={overlap !== null}
          outdatedText={t('house.outdated')}
        />
      </div>
      {overlap ? (
        <Alert variant="destructive">
          <AlertDescription>{t('house.overlap', overlap)}</AlertDescription>
        </Alert>
      ) : null}
    </div>
  );
}

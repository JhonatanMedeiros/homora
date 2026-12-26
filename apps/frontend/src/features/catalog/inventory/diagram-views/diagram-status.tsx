import { Alert, AlertDescription } from '@homora/ui/alert';
import { Button } from '@homora/ui/button';
import { Spinner } from '@homora/ui/spinner';
import { FormError } from '@/components/form-error';
import { t } from '@/i18n/index';
import type { DiagramEditing } from '../diagram-editor/index';

type Props = {
  editing: Pick<DiagramEditing, 'dirty' | 'outdated' | 'submit' | 'reload'> & {
    save: Pick<DiagramEditing['save'], 'isPending' | 'error'>;
  };
  /** Something in the copy has to be put right before it can be stored. */
  blocked?: boolean;
  /** Said when somebody else saved first; names what is being edited. */
  outdatedText?: string;
};

/** Whether the drawing is stored, and what to do when somebody else stored theirs first. */
export function DiagramStatus({ editing, blocked = false, outdatedText }: Props) {
  const { dirty, outdated, save } = editing;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          disabled={!dirty || blocked || save.isPending}
          onClick={editing.submit}
        >
          {save.isPending ? <Spinner data-icon="inline-start" /> : null}
          {t('inventory.save')}
        </Button>
        <span role="status" className="text-sm text-muted-foreground">
          {t(dirty ? 'inventory.diagrams.unsaved' : 'inventory.diagrams.stored')}
        </span>
      </div>
      {save.error ? <FormError>{save.error.message}</FormError> : null}
      {outdated ? (
        <Alert>
          <AlertDescription className="flex flex-wrap items-center gap-3">
            {outdatedText ?? t('inventory.diagrams.outdated')}
            <Button type="button" variant="outline" size="sm" onClick={editing.reload}>
              {t('inventory.diagrams.reload')}
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}
    </div>
  );
}

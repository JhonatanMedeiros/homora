import { useState } from 'react';
import { RotateCcw, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@homora/ui/alert-dialog';
import { Button } from '@homora/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@homora/ui/dropdown-menu';
import { pt, type PlaygroundMessageKey } from '../i18n';
import type { ScenarioId } from '../types';

export function ResetControls({
  scenarioId,
  onResetScenario,
  onClearAll,
}: {
  scenarioId: ScenarioId;
  onResetScenario: () => Promise<void>;
  onClearAll: () => Promise<void>;
}) {
  const [confirmKind, setConfirmKind] = useState<'scenario' | 'all' | null>(null);
  const scenarioName = pt(`pg.scenario.${scenarioId}.name` as PlaygroundMessageKey);

  const handleConfirm = async () => {
    const kind = confirmKind;
    setConfirmKind(null);
    if (kind === 'scenario') {
      await onResetScenario();
      toast.success(pt('pg.resetScenarioDone'));
    } else if (kind === 'all') {
      await onClearAll();
      toast.success(pt('pg.resetAllDone'));
    }
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-8 gap-1.5 px-2.5 text-xs pointer-coarse:min-h-11"
          >
            <RotateCcw aria-hidden="true" className="size-3.5" />
            <span>{pt('pg.reset')}</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-56">
          <DropdownMenuItem onSelect={() => setConfirmKind('scenario')}>
            <RotateCcw aria-hidden="true" />
            {pt('pg.resetScenario')}
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setConfirmKind('all')}>
            <Trash2 aria-hidden="true" />
            {pt('pg.resetAll')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <AlertDialog
        open={confirmKind !== null}
        onOpenChange={(open) => {
          if (!open) setConfirmKind(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirmKind === 'all'
                ? pt('pg.resetAllTitle')
                : pt('pg.resetScenarioTitle', { scenario: scenarioName })}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirmKind === 'all'
                ? pt('pg.resetAllBody')
                : pt('pg.resetScenarioBody', { scenario: scenarioName })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{pt('pg.resetCancel')}</AlertDialogCancel>
            <AlertDialogAction onClick={() => void handleConfirm()}>
              {confirmKind === 'all' ? pt('pg.resetAllConfirm') : pt('pg.resetScenarioConfirm')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

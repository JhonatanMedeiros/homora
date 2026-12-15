import type { ReactNode } from 'react';
import type { Probe } from '@homora/shared';
import { Plus, Radar } from 'lucide-react';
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
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@homora/ui/empty';
import { FormError } from '@/components/form-error';
import { PageHeader } from '@/components/page-header';
import { ConnectivityReferenceHint } from '@/features/monitoring/connectivity-reference-hint';
import { t } from '@/i18n';
import type { FailureReading } from '@/features/monitoring/connectivity-hint';
import { probeTemplates, type ProbeDraft } from './probe-model';

/** The button that starts a new probe. */
export function AddProbeButton({ onAdd }: { onAdd: () => void }) {
  return (
    <Button onClick={onAdd}>
      <Plus />
      {t('probes.add')}
    </Button>
  );
}

export function ProbesHeader({
  actions,
  failed,
  statuses,
  probes,
  onChooseReference,
}: {
  actions?: ReactNode;
  failed: boolean;
  statuses: Record<number, FailureReading | undefined>;
  probes: readonly { connectivityReference?: boolean; agent?: unknown }[] | null;
  onChooseReference: () => void;
}) {
  return (
    <>
      <PageHeader
        title={t('probes.title')}
        description={t('probes.description')}
        actions={actions}
      />
      <FormError>{failed ? t('probes.loadFailed') : ''}</FormError>
      <ConnectivityReferenceHint statuses={statuses} probes={probes} onChoose={onChooseReference} />
    </>
  );
}

/** What there is to do before a first probe exists: start from a template or add one. */
export function ProbesEmpty({
  add,
  onTemplate,
}: {
  add: ReactNode;
  onTemplate: (draft: ProbeDraft) => void;
}) {
  return (
    <Empty className="border border-dashed">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Radar />
        </EmptyMedia>
        <EmptyTitle>{t('probes.empty.title')}</EmptyTitle>
        <EmptyDescription>{t('probes.empty.description')}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <div className="flex flex-wrap justify-center gap-2">
          {probeTemplates.map((template) => (
            <Button
              key={template.id}
              variant="outline"
              onClick={() =>
                onTemplate({ ...template.draft, name: t(`probes.template.${template.id}.name`) })
              }
            >
              {t(`probes.template.${template.id}`)}
            </Button>
          ))}
        </div>
        {add}
      </EmptyContent>
    </Empty>
  );
}

export function DeleteProbeDialog({
  probe,
  onCancel,
  onConfirm,
}: {
  probe: Probe | null;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <AlertDialog open={probe !== null} onOpenChange={(open) => !open && onCancel()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {t('probes.delete.title', { name: probe?.name ?? '' })}
          </AlertDialogTitle>
          <AlertDialogDescription>{t('probes.delete.description')}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={onConfirm}>
            {t('common.remove')}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

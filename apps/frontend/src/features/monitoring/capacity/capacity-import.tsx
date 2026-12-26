import { useState } from 'react';
import { capacity, type ResponseOf } from '@homora/contracts';
import { Button } from '@homora/ui/button';
import { Field, FieldLabel } from '@homora/ui/field';
import { FormSelect, FormSelectOption } from '@homora/ui/form-select';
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
import { api } from '@/lib/api-client';
import { invalidate } from '@/lib/server-state';
import { MaturityBadge, type Maturity } from '@/components/maturity-badge';
import { t } from '@/i18n/index';

export type SourceOption = {
  value: string;
  name: string;
  kind: 'agent' | 'integration-host';
  type?: string;
  maturity?: Maturity;
};
type Draft = ResponseOf<typeof capacity.imports>['drafts'][number];

function useImportedCapacity({
  draft,
  options,
  onError,
}: {
  draft: Draft;
  options: SourceOption[];
  onError: () => void;
}) {
  const [source, setSource] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const choices = options.filter(
    (option) =>
      option.kind === draft.config.source.kind &&
      (option.kind === 'agent' || option.type === draft.config.source.type),
  );
  async function bind() {
    const option = choices.find((choice) => choice.value === source);
    if (!option) return;
    setBusy(true);
    try {
      await api.request(capacity.bindImport, {
        params: { id: draft.id },
        body: { sourceId: option.value.split('|')[1]! },
      });
      await invalidate(capacity.imports, capacity.list);
    } catch {
      onError();
    } finally {
      setBusy(false);
    }
  }
  async function discard() {
    setBusy(true);
    try {
      await api.request(capacity.discardImport, { params: { id: draft.id } });
      await invalidate(capacity.imports);
      setConfirm(false);
    } catch {
      onError();
    } finally {
      setBusy(false);
    }
  }
  return { source, setSource, busy, confirm, setConfirm, choices, bind, discard };
}
type ImportState = ReturnType<typeof useImportedCapacity>;
function DiscardDialog({ state }: { state: ImportState }) {
  return (
    <AlertDialog open={state.confirm} onOpenChange={state.setConfirm}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('capacitySettings.discardTitle')}</AlertDialogTitle>
          <AlertDialogDescription>{t('capacitySettings.discardHint')}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t('capacitySettings.cancel')}</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={state.busy}
            onClick={() => void state.discard()}
          >
            {t('capacitySettings.discard')}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
function ImportTitle({ draft }: { draft: Draft }) {
  return (
    <>
      <strong>
        {draft.config.resourceName} ·{' '}
        {t(
          draft.config.metric === 'cpu'
            ? 'capacity.cpu'
            : draft.config.metric === 'memory'
              ? 'capacity.memory'
              : 'capacity.disk',
        )}
      </strong>
      <p className="text-sm text-muted-foreground">
        {t('capacitySettings.importSource', { name: draft.config.source.name })} ·{' '}
        {draft.config.resourceKey}
      </p>
    </>
  );
}

export function ImportedCapacity({
  draft,
  options,
  onError,
}: {
  draft: Draft;
  options: SourceOption[];
  onError: () => void;
}) {
  const state = useImportedCapacity({ draft, options, onError });
  const { source, setSource, busy, setConfirm, choices, bind } = state;
  return (
    <div className="flex flex-col gap-3 rounded-lg border p-4">
      <ImportTitle draft={draft} />
      <Field>
        <FieldLabel htmlFor={`import-${draft.id}`}>{t('capacitySettings.source')}</FieldLabel>
        <FormSelect
          id={`import-${draft.id}`}
          value={source}
          onChange={(event) => setSource(event.target.value)}
        >
          <FormSelectOption value="">{t('capacitySettings.chooseSource')}</FormSelectOption>
          {choices.map((choice) => (
            <FormSelectOption key={choice.value} value={choice.value}>
              <span className="inline-flex max-w-full flex-wrap items-center gap-x-2 gap-y-1">
                <span>{choice.name}</span>
                {choice.maturity && <MaturityBadge maturity={choice.maturity} />}
              </span>
            </FormSelectOption>
          ))}
        </FormSelect>
      </Field>
      <div className="flex flex-wrap gap-2">
        <Button type="button" disabled={!source || busy} onClick={() => void bind()}>
          {t('capacitySettings.bind')}
        </Button>
        <Button type="button" variant="ghost" disabled={busy} onClick={() => setConfirm(true)}>
          {t('capacitySettings.discard')}
        </Button>
      </div>
      <DiscardDialog state={state} />
    </div>
  );
}

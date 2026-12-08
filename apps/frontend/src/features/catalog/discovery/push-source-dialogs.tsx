import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@homora/ui/dialog';
import { Button } from '@homora/ui/button';
import { t } from '@/i18n';
import { ImportPreview } from '@/features/catalog/transfer/import-preview';
import { SuggestionList } from './suggestion-list';
import { DiscoveryReviewDialog } from './review-dialog';
import { SkippedContainers } from './skipped-containers';
import { AgentChecksDialog } from './agent-checks-dialog';
import { PushSourceAddDialogs } from './push-source-add-dialogs';
import { PushSourceConfirmDialog } from './push-source-confirm-dialog';
import type { usePushSources } from './use-push-sources';

type DialogState = Pick<
  ReturnType<typeof usePushSources>,
  | 'adding'
  | 'setAdding'
  | 'name'
  | 'setName'
  | 'token'
  | 'setToken'
  | 'busy'
  | 'preview'
  | 'setPreview'
  | 'selected'
  | 'setSelected'
  | 'confirm'
  | 'setConfirm'
  | 'change'
  | 'createSource'
  | 'reviewing'
  | 'startReview'
  | 'previewName'
  | 'items'
  | 'checking'
  | 'setChecking'
  | 'load'
>;

export function PushSourceDialogs({ state }: { state: DialogState }) {
  const {
    adding,
    setAdding,
    name,
    setName,
    token,
    setToken,
    busy,
    preview,
    setPreview,
    selected,
    setSelected,
    confirm,
    setConfirm,
    change,
    createSource,
    reviewing,
    startReview,
    previewName,
    items,
  } = state;

  return (
    <>
      <PushSourceAddDialogs
        adding={adding}
        setAdding={setAdding}
        name={name}
        setName={setName}
        busy={busy}
        createSource={createSource}
        token={token}
        setToken={setToken}
      />

      <Dialog
        open={preview !== null}
        onOpenChange={(open) => {
          if (!open) setPreview(null);
        }}
      >
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{t('push.reviewTitle', { name: previewName ?? '' })}</DialogTitle>
            <DialogDescription>{t('push.reviewHint')}</DialogDescription>
          </DialogHeader>
          {preview && (
            <div className="flex flex-col gap-4">
              {items.length === 0 && <p className="text-sm">{t('discovery.none')}</p>}
              {preview.plan.issues.length > 0 && (
                <ImportPreview plan={{ ...preview.plan, services: [] }} />
              )}
              {items.length > 0 && (
                <SuggestionList
                  idPrefix="push"
                  label={t('discovery.list')}
                  items={items}
                  selected={selected}
                  onChange={setSelected}
                />
              )}
              <SkippedContainers
                skipped={preview.skipped ?? []}
                total={preview.skippedTotal ?? 0}
              />
            </div>
          )}
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setPreview(null)}>
              {t('push.cancel')}
            </Button>
            <Button type="button" disabled={busy || selected.size === 0} onClick={startReview}>
              {t('discovery.review')} ({selected.size})
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <DiscoveryReviewDialog review={reviewing} />

      <PushSourceConfirmDialog confirm={confirm} setConfirm={setConfirm} change={change} />
      <AgentChecksDialog
        source={state.checking}
        onOpenChange={(open) => !open && state.setChecking(null)}
        onAccepted={state.load}
      />
    </>
  );
}

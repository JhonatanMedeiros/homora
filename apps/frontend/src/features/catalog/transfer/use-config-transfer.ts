import { toast } from 'sonner';
import { useRef, useState } from 'react';
import { t } from '@/i18n';
import { ApiError, apiErrorText } from '@/lib/api-client';
import { fitsTransfer, MAX_FILE_BYTES, type Preview, type Source } from './transfer-model';
import { useConfigTransferApi } from './use-config-transfer-api';

export const FROM_FILE = 'file';

/** The file, its preview and the choices made before importing, and the import itself. */
export function useConfigTransfer(onImported: () => void | Promise<void>) {
  const [content, setContent] = useState('');
  const [preview, setPreview] = useState<Preview | null>(null);
  const [keepPrivate, setKeepPrivate] = useState(false);
  const [copyRunbooks, setCopyRunbooks] = useState(false);
  const [copyInventory, setCopyInventory] = useState<string[]>([]);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  /** The last import was written; any new file or source starts over. */
  const [applied, setApplied] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [source, setSource] = useState<Source>('homora');
  const [target, setTarget] = useState(FROM_FILE);
  const { pages, preview: requestPreview, apply: requestApply } = useConfigTransferApi();

  /** Identifies the file and source under review; answers for an older one are discarded. */
  const review = useRef(0);

  /** Consent and destination belong to one reviewed file, so none survives a new file. */
  function forgetChoices() {
    review.current += 1;
    setApplied(false);
    setBusy(false);
    setPreview(null);
    setKeepPrivate(false);
    setCopyRunbooks(false);
    setCopyInventory([]);
    setTarget(FROM_FILE);
  }

  function reset() {
    forgetChoices();
    setContent('');
    setFile(null);
  }

  function clearFile() {
    reset();
    setMessage('');
  }

  async function choose(picked: File) {
    forgetChoices();
    setContent('');
    setMessage('');
    if (picked.size > MAX_FILE_BYTES) {
      setMessage(t('transfer.tooLarge'));
      toast.warning(t('transfer.tooLarge'));
      return;
    }
    setFile(picked);
    const current = review.current;
    let text: string;
    try {
      text = await picked.text();
    } catch {
      if (current !== review.current) return;
      setMessage(t('transfer.readFailed'));
      toast.error(t('transfer.readFailed'));
      return;
    }
    if (current !== review.current) return;
    // Sent inside JSON, a file under the limit can still be too big for the request.
    if (!fitsTransfer(text)) {
      setFile(null);
      setMessage(t('transfer.tooLarge'));
      toast.warning(t('transfer.tooLarge'));
      return;
    }
    setContent(text);
    await runPreview(text, source, FROM_FILE);
  }

  async function runPreview(text: string, from: Source, destination = target) {
    const current = review.current;
    setBusy(true);
    setMessage('');
    try {
      const next = await requestPreview(
        text,
        from,
        destination === FROM_FILE ? undefined : Number(destination),
      );
      if (current === review.current) setPreview(next);
    } catch {
      if (current !== review.current) return;
      setPreview(null);
      setMessage(t('transfer.previewFailed'));
      toast.error(t('transfer.previewFailed'));
    } finally {
      if (current === review.current) setBusy(false);
    }
  }

  function changeSource(next: Source) {
    setSource(next);
    setApplied(false);
    review.current += 1;
    setKeepPrivate(false);
    if (content) void runPreview(content, next);
  }

  /** The destination decides which pages have room, so the preview is read again for it. */
  function changeTarget(next: string) {
    setTarget(next);
    if (!content) return;
    review.current += 1;
    void runPreview(content, source, next);
  }

  async function apply() {
    if (!preview) return;
    setBusy(true);
    setMessage('');
    try {
      let body;
      try {
        body = await requestApply({
          content,
          source,
          keepPrivate: source === 'homora' && keepPrivate,
          ...(target !== FROM_FILE && { pageId: Number(target) }),
          expectedVersion: preview.version,
          ...(copyRunbooks && { copyRunbooks }),
          ...(copyInventory.length > 0 && { copyInventory }),
        });
      } catch (error) {
        // The configuration changed since the preview: the user reviews it again.
        if (!(error instanceof ApiError) || error.status !== 409) throw error;
        setMessage(t('transfer.stale'));
        toast.warning(t('transfer.stale'));
        setPreview(null);
        return;
      }
      reset();
      setApplied(true);
      if (body.runbooksCreated)
        toast.success(t('transfer.runbooksDone', { count: body.runbooksCreated }));
      if (body.inventoryCreated)
        toast.success(t('transfer.inventoryDone', { count: body.inventoryCreated }));
      if (body.heartbeatsCreated)
        toast.success(t('transfer.heartbeatsDone', { count: body.heartbeatsCreated }));
      toast.success(
        body.widgetsCreated
          ? t('pageWidgets.importDone', { cards: body.created ?? 0, widgets: body.widgetsCreated })
          : t('transfer.done', { count: body.created ?? 0 }),
      );
      await onImported();
    } catch (error) {
      const failure = apiErrorText(error, t('transfer.applyFailed'));
      setMessage(failure);
      toast.error(failure);
    } finally {
      setBusy(false);
    }
  }

  const summary = preview?.plan.summary;
  const copies = copyRunbooks
    ? (preview?.plan.runbooks?.filter((book) => book.status === 'conflict').length ?? 0)
    : 0;
  /** What the apply button counts: everything added, groups aside. */
  const additions = summary
    ? summary.newServices +
      summary.newWidgets +
      (summary.newHeartbeats ?? 0) +
      (summary.newRunbooks ?? 0) +
      (summary.newInventory ?? 0) +
      (summary.newCapacity ?? 0) +
      copyInventory.length +
      copies
    : 0;
  const hasChanges = additions + (summary?.newGroups ?? 0) + (summary?.newPages ?? 0) > 0;

  return {
    preview,
    keepPrivate,
    setKeepPrivate,
    message,
    busy,
    applied,
    file,
    source,
    target,
    setTarget: changeTarget,
    pages,
    hasChanges,
    additions,
    copyRunbooks,
    setCopyRunbooks,
    copyInventory,
    setCopyInventory,
    reset,
    clearFile,
    choose,
    changeSource,
    apply,
  };
}

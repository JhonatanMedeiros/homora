import { toast } from 'sonner';
import { useEffect, useRef, useState } from 'react';
import type { DiscoveryImport, ReviewOverrides } from '@homora/contracts';
import { t } from '@/i18n';
import { ApiError, apiErrorText } from '@/lib/api-client';
import {
  overridesOf,
  type Evaluation,
  type ReviewEdits,
  type ReviewField,
  type ReviewItem,
  type ReviewResult,
} from './review-model';

const CHECK_DELAY_MS = 350;

/** What a review sends; the source adds its own fields, such as the reviewed inventory version. */
export type ReviewRequest = {
  ids: string[];
  overrides: ReviewOverrides;
  preview?: true;
  expectedVersion?: number;
  fingerprint?: string;
  keepPrivate?: true;
};
export type SendReview = (request: ReviewRequest, signal?: AbortSignal) => Promise<DiscoveryImport>;

/**
 * Review of selected Docker suggestions before anything is created. The server evaluates the
 * selection and edits without persisting (`preview`), and the confirmation sends back the version
 * and fingerprint it showed, so a source, configuration or label change in between is rejected.
 */
export function useDiscoveryReview({
  send,
  sendKey,
  onDone,
}: {
  send: SendReview;
  /** Changes when `send` reaches another source or inventory, which evaluates the review again. */
  sendKey: string;
  onDone: () => void | Promise<void>;
}) {
  const [items, setItems] = useState<ReviewItem[] | null>(null);
  const [edits, setEdits] = useState<ReviewEdits>({});
  const [evaluation, setEvaluation] = useState<Evaluation | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [outcome, setOutcome] = useState<ReviewResult[] | null>(null);
  const [allowPrivate, setAllowPrivate] = useState(false);
  const [recheck, setRecheck] = useState(0);
  const latestSend = useRef(send);
  useEffect(() => {
    latestSend.current = send;
  });

  const requestedCheck = useRef(`${sendKey}#${recheck}`);
  useEffect(() => {
    // A new payload or an explicit recheck starts a check, and only the latest one answers.
    const generation = `${sendKey}#${recheck}`;
    requestedCheck.current = generation;
    if (!items || outcome) return;
    const controller = new AbortController();
    const isCurrent = () =>
      !controller.signal.aborted && Object.is(requestedCheck.current, generation);
    const timer = setTimeout(() => {
      void (async () => {
        try {
          const body = await latestSend.current(
            {
              ids: items.map((item) => item.id),
              overrides: overridesOf(items, edits),
              preview: true,
            },
            controller.signal,
          );
          if (!isCurrent()) return;
          if ('fingerprint' in body) setEvaluation(body);
          else {
            setEvaluation(null);
            setNotice(t('discovery.reviewFailed'));
          }
        } catch (error) {
          if (isCurrent()) {
            setEvaluation(null);
            setNotice(apiErrorText(error, t('discovery.reviewFailed')));
          }
        }
      })();
    }, CHECK_DELAY_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [sendKey, items, edits, outcome, recheck]);

  function open(next: ReviewItem[]) {
    setItems(next);
    setEdits({});
    setEvaluation(null);
    setOutcome(null);
    setNotice('');
  }

  function close() {
    setItems(null);
    setEvaluation(null);
    setOutcome(null);
    setNotice('');
  }

  function edit(id: string, field: ReviewField, value: string) {
    setNotice('');
    setEvaluation(null);
    setEdits((current) => ({ ...current, [id]: { ...current[id], [field]: value } }));
  }

  /** True while the server has not yet evaluated the current selection and edits. */
  const checking = items !== null && outcome === null && evaluation === null && notice === '';

  /** Cards that would be created right now. */
  const creatable = evaluation?.results.filter((result) => result.status === 'created').length ?? 0;

  async function confirm() {
    if (!items || !evaluation || creatable === 0) return;
    setBusy(true);
    setNotice('');
    try {
      let data: DiscoveryImport;
      try {
        data = await send({
          ids: items.map((item) => item.id),
          overrides: overridesOf(items, edits),
          expectedVersion: evaluation.version,
          fingerprint: evaluation.fingerprint,
          ...(allowPrivate ? { keepPrivate: true } : {}),
        });
      } catch (error) {
        if (!(error instanceof ApiError)) throw error;
        const failure = apiErrorText(error, t('discovery.reviewFailed'));
        setNotice(error.status === 409 ? `${failure} ${t('discovery.changed')}` : failure);
        toast.error(failure);
        setEvaluation(null);
        setRecheck((value) => value + 1);
        return;
      }
      setOutcome(data.results);
      toast.success(t('discovery.added', { count: 'created' in data ? data.created : 0 }));
      await onDone();
    } catch {
      setNotice(t('discovery.reviewFailed'));
      toast.error(t('discovery.reviewFailed'));
    } finally {
      setBusy(false);
    }
  }

  return {
    items,
    edits,
    edit,
    evaluation,
    checking,
    busy,
    notice,
    outcome,
    creatable,
    allowPrivate,
    setAllowPrivate,
    open,
    close,
    confirm,
  };
}

export type DiscoveryReview = ReturnType<typeof useDiscoveryReview>;

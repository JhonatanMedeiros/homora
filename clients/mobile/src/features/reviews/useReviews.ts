import { useCallback, useEffect, useState } from 'react';
import type { PendingReview } from '@homora/device-contract';
import type { Connection } from '../../data/api';
import { sameConnection } from '../../data/connections';
import { listReviews, reviewCapability } from '../../data/review-api';
import { loadReviewCredential } from '../../data/review-credential';
import { loadConnection } from '../../data/storage';
import { t } from '../../i18n/i18n';

export function useReviews(connection: Connection) {
  const [items, setItems] = useState<PendingReview[] | null>(null);
  const [next, setNext] = useState<string | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const load = useCallback(
    async (after?: string) => {
      try {
        const token = await loadReviewCredential(connection.id, connection.url);
        setBusy(true);
        setError('');
        if (!token) return setError(t('reviewNoAccess'));
        const capability = await reviewCapability(connection);
        if (!capability.ok)
          return setError(
            t(capability.failure === 'unsupported' ? 'reviewOldServer' : 'reviewUnavailable'),
          );
        const result = await listReviews(connection, token, after);
        if (!sameConnection(await loadConnection(), connection)) return;
        if (!result.ok)
          return setError(
            t(result.failure === 'unauthorized' ? 'reviewNoAccess' : 'reviewUnavailable'),
          );
        setItems((previous) =>
          after ? [...(previous ?? []), ...result.value.items] : result.value.items,
        );
        setNext(result.value.next);
      } catch {
        setError(t('reviewUnavailable'));
      } finally {
        setBusy(false);
      }
    },
    [connection],
  );
  useEffect(() => {
    let active = true;
    void loadReviewCredential(connection.id, connection.url)
      .then(async (token) => {
        if (!active) return;
        if (!token) {
          setError(t('reviewNoAccess'));
          setBusy(false);
          return;
        }
        const capability = await reviewCapability(connection);
        if (!active) return;
        if (!capability.ok) {
          setError(
            t(capability.failure === 'unsupported' ? 'reviewOldServer' : 'reviewUnavailable'),
          );
          setBusy(false);
          return;
        }
        const result = await listReviews(connection, token);
        if (!active || !sameConnection(await loadConnection(), connection)) return;
        if (result.ok) {
          setItems(result.value.items);
          setNext(result.value.next);
        } else
          setError(t(result.failure === 'unauthorized' ? 'reviewNoAccess' : 'reviewUnavailable'));
        setBusy(false);
        return null;
      })
      .catch(() => {
        if (active) {
          setError(t('reviewUnavailable'));
          setBusy(false);
        }
      });
    return () => {
      active = false;
    };
  }, [connection]);
  return { items, next, busy, error, refresh: () => load(), more: () => next && load(next) };
}

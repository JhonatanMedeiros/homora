import { useCallback, useEffect, useState } from 'react';
import type { PhoneReview } from '@homora/device-contract';
import type { Connection } from '../../data/api';
import { sameConnection } from '../../data/connections';
import { decideReview, getReview } from '../../data/review-api';
import { loadReviewCredential } from '../../data/review-credential';
import { loadConnection } from '../../data/storage';
import { t } from '../../i18n/i18n';

export function useReviewDetail(connection: Connection, id: string) {
  const [review, setReview] = useState<PhoneReview | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const load = useCallback(async () => {
    try {
      const token = await loadReviewCredential(connection.id, connection.url);
      setBusy(true);
      setError('');
      if (!token) return setError(t('reviewNoAccess'));
      const result = await getReview(connection, token, id);
      if (!sameConnection(await loadConnection(), connection)) return;
      if (!result.ok || result.value.id !== id) return setError(t('reviewUnavailable'));
      setReview(result.value);
    } catch {
      setError(t('reviewUnavailable'));
    } finally {
      setBusy(false);
    }
  }, [connection, id]);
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
        const result = await getReview(connection, token, id);
        if (!active || !sameConnection(await loadConnection(), connection)) return;
        if (result.ok && result.value.id === id) setReview(result.value);
        else setError(t('reviewUnavailable'));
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
  }, [connection, id]);
  async function decide(approve: boolean) {
    if (!review || busy) return;
    setBusy(true);
    try {
      const token = await loadReviewCredential(connection.id, connection.url);
      if (!token || !sameConnection(await loadConnection(), connection)) {
        setReview(null);
        return setError(t('reviewNoAccess'));
      }
      const result = await decideReview(connection, token, id, review.version, approve);
      setReview(null);
      if (!sameConnection(await loadConnection(), connection)) return;
      if (result.ok) setDone(true);
      else {
        await load();
        setError(t(result.failure === 'unreachable' ? 'reviewUnknownResult' : 'reviewUnavailable'));
      }
    } catch {
      setReview(null);
      await load();
      setError(t('reviewUnknownResult'));
    } finally {
      setBusy(false);
    }
  }
  return { review, busy, error, done, load, decide };
}

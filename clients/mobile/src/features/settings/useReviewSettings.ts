import { useEffect, useState } from 'react';
import { qrScanner } from '../../../modules/qr-scanner';
import type { Connection } from '../../data/api';
import { sameConnection } from '../../data/connections';
import { loadConnection, loadConnections } from '../../data/storage';
import { bindReview, revokeReview, reviewCapability } from '../../data/review-api';
import {
  forgetReviewCredential,
  loadReviewCredential,
  saveReviewCredential,
} from '../../data/review-credential';
import { parseReviewPairing } from '../../data/review-pairing';
import { t } from '../../i18n/i18n';

export function useReviewSettings(connection: Connection) {
  const [token, setToken] = useState('');
  const [connected, setConnected] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { id, url } = connection;
  useEffect(() => {
    let active = true;
    void loadReviewCredential(id, url).then((value) => active && setConnected(Boolean(value)));
    return () => {
      active = false;
    };
  }, [id, url]);
  async function pair(candidate: string) {
    if (!connection.url.startsWith('https://')) return setError(t('reviewHttps'));
    setBusy(true);
    setError('');
    try {
      const capability = await reviewCapability(connection);
      if (!capability.ok)
        return setError(
          t(capability.failure === 'unsupported' ? 'reviewOldServer' : 'reviewPairError'),
        );
      const bound = await bindReview(connection, candidate);
      if (!bound.ok || !sameConnection(await loadConnection(), connection))
        return setError(t('reviewPairError'));
      await saveReviewCredential(connection.id, connection.url, candidate);
      if (!(await loadConnections()).some((entry) => sameConnection(entry, connection))) {
        await forgetReviewCredential(connection.id);
        return setError(t('reviewPairError'));
      }
      setToken('');
      setConnected(true);
    } catch {
      setError(t('reviewPairError'));
    } finally {
      setBusy(false);
    }
  }
  async function scan() {
    try {
      const text = await qrScanner?.scan();
      if (!text) return;
      const candidate = parseReviewPairing(text, connection.url);
      if (!candidate) return setError(t('reviewPairError'));
      await pair(candidate);
    } catch {
      setError(t('reviewPairError'));
    }
  }
  async function forget() {
    try {
      setBusy(true);
      const credential = await loadReviewCredential(connection.id, connection.url);
      if (credential) {
        const result = await revokeReview(connection, credential);
        if (!result.ok && !result.revoked) return setError(t('reviewForgetError'));
      }
      await forgetReviewCredential(connection.id);
      setConnected(false);
    } catch {
      setError(t('reviewPairError'));
    } finally {
      setBusy(false);
    }
  }
  return {
    token,
    setToken,
    connected,
    busy,
    error,
    pair,
    scan,
    forget,
    canScan: Boolean(qrScanner),
  };
}

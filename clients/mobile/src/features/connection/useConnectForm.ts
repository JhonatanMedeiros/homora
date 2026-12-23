import { isTokenShaped } from '@homora/device-contract';
import { useState } from 'react';
import { qrScanner } from '../../../modules/qr-scanner';
import { fetchStatus, normalizeServerUrl, type Server } from '../../data/api';
import { useServer } from '../../data/ServerProvider';
import { t } from '../../i18n/i18n';
import { failureKey } from '../../i18n/messages';
import { parsePairing } from './pairing';

/** The fields of the connect form, and what checking and scanning a server do. */
export function useConnectForm(onDone?: () => void) {
  const { connect: onConnected } = useServer();
  const [server, setServer] = useState('');
  const [token, setToken] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Saved only after the server accepts it, so a typo never becomes the stored connection.
  async function verify(connection: Server) {
    setError('');
    setBusy(true);
    const result = await fetchStatus(connection);
    setBusy(false);
    if (!result.ok) return setError(t(failureKey[result.failure]));
    try {
      await onConnected(connection);
      onDone?.();
    } catch {
      setError(t('reviewForgetError'));
    }
  }

  function connect() {
    const url = normalizeServerUrl(server, __DEV__);
    if (!url) return setError(t('invalidServer'));
    if (!isTokenShaped(token.trim())) return setError(t('invalidToken'));
    void verify({ url, token: token.trim() });
  }

  async function scan() {
    setError('');
    let text: string | null | undefined;
    try {
      text = await qrScanner?.scan();
    } catch (cause) {
      console.warn(cause);
      return setError(t('scannerFailed'));
    }
    // The person closed the scanner.
    if (!text) return;
    const connection = parsePairing(text, __DEV__);
    if (!connection) return setError(t('invalidQr'));
    // Fills the fields too, so the address can be seen and corrected if the server refuses it.
    setServer(connection.url);
    setToken(connection.token);
    await verify(connection);
  }

  return { server, setServer, token, setToken, error, busy, connect, scan };
}

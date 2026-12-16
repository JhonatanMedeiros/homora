import { useEffect, useState } from 'react';
import type { Device, IssuedDevice } from '@homora/shared';
import { devices as deviceRoutes } from '@homora/contracts';
import { api, apiErrorText } from '@/lib/api-client';
import { t } from '@/i18n/index';

const list = async () => (await api.request(deviceRoutes.list)).devices;

const message = (error: unknown, fallback: string) => apiErrorText(error, fallback);

/** The devices that hold a token, and issuing and revoking them. */
export function useDevices() {
  const [devices, setDevices] = useState<Device[] | null>(null);
  const [name, setName] = useState('');
  const [issued, setIssued] = useState<IssuedDevice | null>(null);
  const [revoking, setRevoking] = useState<Device | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    list()
      .then((items) => active && setDevices(items))
      .catch((cause) => active && setError(message(cause, t('devices.loadError'))));
    return () => {
      active = false;
    };
  }, []);

  async function create() {
    setBusy(true);
    setError('');
    try {
      const created = await api.request(deviceRoutes.issue, { body: { name } });
      setIssued(created);
      setName('');
      setDevices(await list());
    } catch (cause) {
      setError(message(cause, t('devices.createError')));
    } finally {
      setBusy(false);
    }
  }

  async function revoke(device: Device) {
    setBusy(true);
    setError('');
    try {
      await api.request(deviceRoutes.revoke, { params: { id: device.id } });
      if (issued?.id === device.id) setIssued(null);
      setDevices(await list());
    } catch (cause) {
      setError(message(cause, t('devices.revokeError')));
    } finally {
      setBusy(false);
    }
  }

  return {
    devices,
    name,
    setName,
    issued,
    setIssued,
    revoking,
    setRevoking,
    busy,
    error,
    setError,
    create,
    revoke,
  };
}

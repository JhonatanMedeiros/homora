import { useState } from 'react';
import { reviewDevices, type ResponseOf } from '@homora/contracts';
import type { Device } from '@homora/shared';
import { api } from '@/lib/api-client';
import { invalidate, useApiQuery } from '@/lib/server-state';

type ReviewDevice = ResponseOf<typeof reviewDevices.list>['devices'][number];
type Issued = ResponseOf<typeof reviewDevices.issue>;

export function useReviewDevices() {
  const listed = useApiQuery(reviewDevices.list);
  const [granting, setGranting] = useState<Device | null>(null);
  const [revoking, setRevoking] = useState<ReviewDevice | null>(null);
  const [issued, setIssued] = useState<Issued | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  async function grant(device: Device) {
    setBusy(true);
    setError(false);
    try {
      const created = await api.request(reviewDevices.issue, {
        body: { deviceId: device.id, name: device.name, confirmed: true },
      });
      setIssued(created);
      setGranting(null);
      await invalidate(reviewDevices.list);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  async function revoke(device: ReviewDevice) {
    setBusy(true);
    setError(false);
    try {
      await api.request(reviewDevices.revoke, { params: { id: device.id } });
      if (issued?.id === device.id) setIssued(null);
      setRevoking(null);
      await invalidate(reviewDevices.list);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  return {
    listed,
    granting,
    setGranting,
    revoking,
    setRevoking,
    issued,
    setIssued,
    busy,
    error,
    setError,
    grant,
    revoke,
  };
}

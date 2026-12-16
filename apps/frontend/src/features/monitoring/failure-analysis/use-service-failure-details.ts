import { useEffect, useState, useRef } from 'react';
import type { ServiceStatus } from '@/lib/services';
import { services } from '@homora/contracts';
import { api } from '@/lib/api-client';

export type FailureCheck = Pick<ServiceStatus, 'status' | 'reason' | 'httpStatus' | 'latencyMs'> & {
  observedAt: number;
};
export type FailureDetails = {
  recent: FailureCheck[];
  failingSince: number | null;
  failingSinceIsApproximate: boolean;
  lastSuccess: { observedAt: number; latencyMs: number | null } | null;
};
export type FailureDetailsState = FailureDetails | 'loading' | 'error';

/** Loads recent status history when a service failure or its latest attempt changes. */
export function useServiceFailureDetails(serviceId: number, lastAttempt: string | null) {
  const [detail, setDetail] = useState<FailureDetailsState>('loading');
  const requestedLastAttempt = useRef(lastAttempt);
  useEffect(() => {
    const generation = lastAttempt;
    requestedLastAttempt.current = generation;
    let active = true;
    api
      .request(services.failureDetails, { params: { id: serviceId } })
      .then(
        (data) => active && Object.is(requestedLastAttempt.current, generation) && setDetail(data),
      )
      .catch(
        () => active && Object.is(requestedLastAttempt.current, generation) && setDetail('error'),
      );
    return () => {
      active = false;
    };
  }, [serviceId, lastAttempt]);
  return detail;
}

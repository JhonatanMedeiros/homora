import { useEffect, useMemo, useState } from 'react';
import { useNow } from '@/hooks/use-now';
import { nextChange, rulesAt, type TvRule } from './schedule';

/** The rules in force now and the next change, worked out again after sleep. */
export function useSchedule(rules: TvRule[]) {
  const tick = useNow(5000);
  const [woke, setWoke] = useState(0);
  useEffect(() => {
    const back = () => document.visibilityState === 'visible' && setWoke(Date.now());
    document.addEventListener('visibilitychange', back);
    return () => document.removeEventListener('visibilitychange', back);
  }, []);
  const minute = Math.floor(Math.max(tick, woke) / 60_000) * 60_000;
  return useMemo(
    () => ({ inForce: rulesAt(rules, minute), next: nextChange(rules, minute) }),
    [rules, minute],
  );
}
export type TvScheduleNow = ReturnType<typeof useSchedule>;

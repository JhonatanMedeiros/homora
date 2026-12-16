import { useState } from 'react';
import type { TvRule } from '../scheduling/index';

/** A scheduled rest, until someone asks for the presentation back; the next span rests again. */
export function useRest(rule: TvRule | undefined) {
  const [woken, setWoken] = useState<string | null>(null);
  if (!rule && woken !== null) setWoken(null);
  return {
    resting: rule !== undefined && woken !== rule.id,
    wake: () => setWoken(rule?.id ?? null),
  };
}

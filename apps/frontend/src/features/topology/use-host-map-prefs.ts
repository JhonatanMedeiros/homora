import { useState } from 'react';
import { readStorage, writeStorage } from '@/lib/app-storage';

const KEY = 'homora-map-connections';

/** Whether dependency arrows are drawn; saved in this browser and on by default. */
export function useMapConnections() {
  const [on, setOn] = useState(() => readStorage(KEY) !== 'off');
  const set = (next: boolean) => {
    setOn(next);
    writeStorage(KEY, next ? 'on' : 'off');
  };
  return [on, set] as const;
}

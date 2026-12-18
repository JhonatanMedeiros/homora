import { useState } from 'react';
import type { ServiceView } from '../../data/preference-values';
import { loadPreferences, savePreferences } from '../../data/preferences';

/** List or grid, remembered on this phone. */
export function useServiceView() {
  const [view, setView] = useState<ServiceView>(() => loadPreferences().servicesView);
  const change = (next: ServiceView) => {
    savePreferences({ servicesView: next });
    setView(next);
  };
  return [view, change] as const;
}

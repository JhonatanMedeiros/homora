/**
 * Optional runtime boundary registered exclusively by the standalone Playground entry
 * (`src/playground/main.tsx`). The regular production entry never registers a runtime, so normal
 * builds contain no playground code and no flag or query parameter can enable simulation mode.
 */
export type PlaygroundRuntime = {
  /** Opens simulated service details instead of launching an external service URL. */
  openService: (serviceId: number, address?: string) => void;
  /** Namespace prefix isolating browser preferences from any installed Homora instance. */
  storagePrefix: string;
  /** Notified when browser storage rejects a write (denied or quota exceeded). */
  onStorageWriteFailed?: (error: unknown) => void;
};

let runtime: PlaygroundRuntime | null = null;

export function registerPlaygroundRuntime(next: PlaygroundRuntime | null) {
  runtime = next;
}

export function getPlaygroundRuntime(): PlaygroundRuntime | null {
  return runtime;
}

export function isPlaygroundMode(): boolean {
  return runtime !== null;
}

export function remoteImagesAllowed(): boolean {
  return runtime === null;
}

export function externalFeedsDisabled(): boolean {
  return runtime !== null;
}

/**
 * Intercepts a service anchor click when running in the Playground so activation opens simulated
 * details instead of navigating to an external URL. Returns true when handled.
 */
export function handleServiceLaunch(
  event: { preventDefault: () => void; stopPropagation?: () => void },
  serviceId: number,
  address?: string,
): boolean {
  if (!runtime) return false;
  event.preventDefault();
  runtime.openService(serviceId, address);
  return true;
}

/** Opens a service programmatically in Playground mode; returns false in the regular app. */
export function launchSimulatedService(serviceId: number, address?: string): boolean {
  if (!runtime) return false;
  runtime.openService(serviceId, address);
  return true;
}

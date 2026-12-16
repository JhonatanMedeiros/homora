import { requireOptionalNativeModule } from 'expo';

type WearSync = {
  send(url: string, token: string, pairing: string): Promise<void>;
  clear(): Promise<void>;
  /** Generic labels on the watch face and tile. */
  setDiscreet(discreet: boolean): Promise<void>;
};

/** Null outside Android builds that include the module. */
export const wearSync = requireOptionalNativeModule<WearSync>('WearSync');

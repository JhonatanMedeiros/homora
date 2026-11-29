import { requireOptionalNativeModule } from 'expo';

type WearSync = {
  send(url: string, token: string): Promise<void>;
  clear(): Promise<void>;
};

/** Null outside Android builds that include the module. */
export const wearSync = requireOptionalNativeModule<WearSync>('WearSync');

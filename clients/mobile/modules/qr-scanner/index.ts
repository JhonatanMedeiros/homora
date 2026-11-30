import { requireOptionalNativeModule } from 'expo';

type QrScanner = {
  /** Resolves with the text of the code, or null when the person closes the scanner. */
  scan(): Promise<string | null>;
};

/** Null outside Android builds that include the module. */
export const qrScanner = requireOptionalNativeModule<QrScanner>('QrScanner');

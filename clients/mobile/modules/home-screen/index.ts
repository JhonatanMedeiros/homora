import { requireOptionalNativeModule } from 'expo';

/** The widgets and launcher shortcuts, drawn natively. Arguments travel as JSON text. */
type HomeScreen = {
  setAppearance(json: string): void;
  setPairing(pairing: string | null): void;
  publish(json: string): void;
  publishFailure(pairing: string, failure: string): void;
  removePairing(pairing: string): void;
  adoptSharedSelection(json: string): void;
  placedWidgets(): string;
  configure(widget: number): void;
  setShortcuts(json: string): void;
  shortcutPairing(): string | null;
  shortcutCapacity(): number;
};

/** Null outside Android builds that include the module. */
export const homeScreen = requireOptionalNativeModule<HomeScreen>('HomeScreen');

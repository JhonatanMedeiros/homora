export type NativeColorKey =
  | 'background'
  | 'card'
  | 'surface'
  | 'border'
  | 'ink'
  | 'muted'
  | 'ember'
  | 'onEmber'
  | 'emberText'
  | 'emberSoft'
  | 'ok'
  | 'down'
  | 'warn'
  | 'okSoft'
  | 'downSoft'
  | 'warnSoft';

export type NativeColors = Readonly<Record<NativeColorKey, string>>;

export type MobileColors = Readonly<
  Record<
    | NativeColorKey
    | 'cardSoft'
    | 'hero'
    | 'heroInk'
    | 'heroMuted'
    | 'heroPill'
    | 'dock'
    | 'dockInk'
    | 'cta'
    | 'ctaInk',
    string
  >
>;

export const nativeLight: NativeColors;
export const nativeDark: NativeColors;
export const mobileLight: MobileColors;
export const mobileDark: MobileColors;
export const layout: {
  readonly spacing: Readonly<Record<'xs' | 'sm' | 'md' | 'lg' | 'xl', number>>;
  readonly radius: Readonly<Record<'sm' | 'md' | 'lg' | 'xl' | 'xxl' | 'card' | 'pill', number>>;
  readonly control: Readonly<Record<'height' | 'touch', number>>;
  readonly type: Readonly<Record<'caption' | 'body' | 'headline' | 'title' | 'display', number>>;
  readonly font: Readonly<
    Record<
      | 'webSans'
      | 'webMono'
      | 'nativeSans'
      | 'nativeSansMedium'
      | 'nativeSansSemiBold'
      | 'nativeSansBold'
      | 'nativeDisplay'
      | 'nativeDisplayBold'
      | 'nativeDisplayBlack'
      | 'nativeMono'
      | 'nativeMonoSemiBold',
      string
    >
  >;
};

export type ButtonVariant = 'default' | 'destructive' | 'outline' | 'secondary' | 'ghost' | 'link';

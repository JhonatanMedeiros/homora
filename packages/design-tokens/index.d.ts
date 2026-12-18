export type NativeColors = Readonly<
  Record<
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
    | 'warnSoft',
    string
  >
>;
export const nativeLight: NativeColors;
export const nativeDark: NativeColors;
export const layout: {
  readonly spacing: Readonly<Record<'xs' | 'sm' | 'md' | 'lg' | 'xl', number>>;
  readonly radius: Readonly<Record<'sm' | 'md' | 'lg' | 'xl' | 'xxl', number>>;
  readonly control: Readonly<Record<'height' | 'touch', number>>;
  readonly type: Readonly<Record<'caption' | 'body' | 'headline' | 'title' | 'display', number>>;
  readonly font: Readonly<Record<'webSans' | 'webMono' | 'nativeSans' | 'nativeMono', string>>;
};

export type ButtonVariant = 'default' | 'destructive' | 'outline' | 'secondary' | 'ghost' | 'link';

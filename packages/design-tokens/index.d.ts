export type NativeColors = Readonly<
  Record<
    | 'background'
    | 'card'
    | 'border'
    | 'ink'
    | 'muted'
    | 'ember'
    | 'onEmber'
    | 'ok'
    | 'down'
    | 'warn',
    string
  >
>;
export const nativeLight: NativeColors;
export const nativeDark: NativeColors;
export const layout: {
  readonly spacing: Readonly<Record<'xs' | 'sm' | 'md' | 'lg' | 'xl', number>>;
  readonly radius: Readonly<Record<'sm' | 'md' | 'lg' | 'xl', number>>;
  readonly control: Readonly<Record<'height' | 'touch', number>>;
  readonly type: Readonly<Record<'caption' | 'body' | 'title', number>>;
  readonly font: Readonly<Record<'webSans' | 'webMono' | 'nativeSans' | 'nativeMono', string>>;
};

export type ButtonVariant = 'default' | 'destructive' | 'outline' | 'secondary' | 'ghost' | 'link';

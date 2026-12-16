import { useLayoutEffect, useRef, type ComponentProps } from 'react';
import type { Appearance, ThemeName } from '@homora/shared';
import { applyAppearance } from './appearance';

/** A box painted with `appearance` in one theme, independent of the page around it. */
export function AppearanceScopeBox({
  appearance,
  theme,
  ...props
}: ComponentProps<'div'> & { appearance: Appearance; theme: ThemeName }) {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (box.current) applyAppearance(appearance, box.current);
  }, [appearance]);
  return <div {...props} ref={box} data-preview={theme} />;
}

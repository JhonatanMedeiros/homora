import { useEffect, useRef, useState } from 'react';
import { prefersReducedMotion, useMotionPreference } from '@/hooks/use-motion-preference';

const DEFAULT_FORMAT = (value: number) => String(Math.round(value));

type Props = {
  value: number;
  /** Formats each intermediate value; defaults to rounding to an integer. */
  format?: (value: number) => string;
  /** Transition duration in milliseconds when `value` changes. */
  duration?: number;
};

/**
 * Smoothly interpolates numeric KPI changes with cubic ease-out while keeping initial renders
 * immediate and respecting reduced-motion preferences.
 */
export function AnimatedNumber({ value, format = DEFAULT_FORMAT, duration = 260 }: Props) {
  const { motion } = useMotionPreference();
  const skipMotion =
    motion === 'reduced' ||
    prefersReducedMotion() ||
    duration <= 0 ||
    typeof requestAnimationFrame !== 'function';
  const [display, setDisplay] = useState(value);
  const currentRef = useRef(value);

  useEffect(() => {
    if (skipMotion) {
      currentRef.current = value;
      return;
    }
    const from = currentRef.current;
    if (from === value) return;

    let frame = 0;
    const start = performance.now();
    const step = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - (1 - progress) ** 3;
      const next = from + (value - from) * eased;
      currentRef.current = progress >= 1 ? value : next;
      setDisplay(currentRef.current);
      if (progress < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value, duration, skipMotion]);

  return <>{format(skipMotion ? value : display)}</>;
}

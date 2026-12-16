import { useEffect, useState } from 'react';

/** How long the picture stays put, and how far it moves: well inside the safe margins. */
export const SHIFT_MS = 120_000;
const OFFSETS = [
  [0, 0],
  [4, 0],
  [4, 4],
  [0, 4],
  [-4, 4],
  [-4, 0],
  [-4, -4],
  [0, -4],
  [4, -4],
] as const;

/**
 * Moves the picture a few pixels now and then, so lines do not rest on the same ones. It may help
 * against image retention; it guarantees nothing. Off for people who asked for less motion.
 */
export function usePixelShift(wanted: boolean): string | undefined {
  const [step, setStep] = useState(0);
  const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
  const active = wanted && !still;
  useEffect(() => {
    if (!active) return;
    const timer = window.setInterval(() => setStep((now) => (now + 1) % OFFSETS.length), SHIFT_MS);
    return () => window.clearInterval(timer);
  }, [active]);
  if (!active) return undefined;
  const [x, y] = OFFSETS[step]!;
  return `translate(${x}px, ${y}px)`;
}

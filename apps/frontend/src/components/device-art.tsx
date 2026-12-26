/**
 * Homora's own flat drawings of the things on a network, in a 64 by 64 box and colored by the
 * theme. Which one a thing gets comes from its record, never from its name or maker. They decorate
 * a name that is always written beside them, and no color in them reports a state.
 */
import type { ReactNode } from 'react';
import type { DeviceType } from '@homora/shared';
import { cn } from '@homora/ui/lib/utils';

export type ArtKind = DeviceType | 'internet' | 'unknown';

const FILL = {
  light: 'fill-art-light',
  mid: 'fill-art-mid',
  dark: 'fill-art-dark',
  screen: 'fill-art-screen',
  cool: 'fill-art-cool',
  ember: 'fill-primary',
};
type Tone = keyof typeof FILL;

const box = (x: number, y: number, width: number, height: number, radius: number, tone: Tone) => (
  <rect x={x} y={y} width={width} height={height} rx={radius} className={FILL[tone]} />
);
const dot = (cx: number, cy: number, r: number, tone: Tone) => (
  <circle cx={cx} cy={cy} r={r} className={FILL[tone]} />
);

const ART: Record<ArtKind, () => ReactNode> = {
  router: () => (
    <>
      {box(13, 12, 4, 26, 2, 'dark')}
      {box(47, 12, 4, 26, 2, 'dark')}
      {box(30, 8, 4, 28, 2, 'dark')}
      {box(6, 34, 52, 18, 5, 'light')}
      {box(6, 45, 52, 7, 3, 'mid')}
      {dot(13, 40, 1.8, 'ember')}
      {dot(19, 40, 1.8, 'ember')}
      {dot(25, 40, 1.8, 'cool')}
      {box(40, 38, 12, 3, 1.5, 'mid')}
    </>
  ),
  switch: () => (
    <>
      {box(4, 22, 56, 22, 4, 'dark')}
      {[10, 19, 28, 37, 46].map((x, index) => (
        <g key={x}>
          {box(x, 30, 7, 8, 1, 'light')}
          {dot(x + 3.5, 26.5, 1.3, index < 4 ? 'ember' : 'mid')}
        </g>
      ))}
    </>
  ),
  'access-point': () => (
    <>
      <ellipse cx="32" cy="42" rx="27" ry="14" className="fill-art-mid" />
      <ellipse cx="32" cy="38" rx="27" ry="14" className="fill-art-light" />
      <ellipse
        cx="32"
        cy="37"
        rx="9"
        ry="4.5"
        fill="none"
        strokeWidth="2"
        className="stroke-art-cool"
      />
      <path
        d="M20 16a17 17 0 0 1 24 0M25 20a10 10 0 0 1 14 0"
        fill="none"
        strokeWidth="2.5"
        strokeLinecap="round"
        className="stroke-primary"
      />
    </>
  ),
  server: () => (
    <>
      {box(8, 22, 48, 24, 5, 'light')}
      {box(8, 38, 48, 8, 4, 'mid')}
      {box(14, 28, 18, 3, 1.5, 'dark')}
      {box(14, 33, 12, 2, 1, 'mid')}
      {dot(48, 31, 3, 'ember')}
      {dot(40, 31, 1.8, 'cool')}
    </>
  ),
  'mini-pc': () => (
    <>
      {box(12, 22, 40, 24, 6, 'dark')}
      {box(12, 40, 40, 6, 3, 'mid')}
      {dot(21, 31, 3, 'ember')}
      {box(30, 29, 14, 3, 1.5, 'mid')}
      {box(30, 35, 9, 2, 1, 'screen')}
      {box(18, 46, 8, 4, 2, 'dark')}
      {box(38, 46, 8, 4, 2, 'dark')}
    </>
  ),
  nas: () => (
    <>
      {box(13, 8, 38, 48, 4, 'dark')}
      {[14, 24, 34].map((y) => (
        <g key={y}>
          {box(18, y, 28, 8, 1.5, 'mid')}
          {dot(42, y + 4, 1.4, 'cool')}
        </g>
      ))}
      {box(18, 46, 14, 4, 2, 'screen')}
      {dot(43, 48, 2.5, 'ember')}
    </>
  ),
  ups: () => (
    <>
      {box(16, 8, 32, 50, 5, 'dark')}
      {box(22, 15, 20, 10, 2, 'screen')}
      <path d="M34 30l-8 12h6l-2 10 8-13h-6z" className="fill-primary" />
    </>
  ),
  desktop: () => (
    <>
      {box(4, 14, 40, 29, 3, 'dark')}
      {box(7, 17, 34, 23, 1.5, 'screen')}
      {box(11, 22, 14, 3, 1.5, 'ember')}
      {box(11, 28, 22, 3, 1.5, 'cool')}
      {box(21, 43, 6, 7, 0, 'mid')}
      {box(13, 50, 22, 3, 1.5, 'mid')}
      {box(48, 16, 13, 37, 3, 'light')}
      {dot(54.5, 23, 2.2, 'ember')}
      {box(51, 29, 7, 2, 1, 'mid')}
      {box(51, 34, 7, 2, 1, 'mid')}
    </>
  ),
  laptop: () => (
    <>
      {box(11, 12, 42, 29, 3, 'dark')}
      {box(14, 15, 36, 23, 1.5, 'screen')}
      {box(18, 20, 16, 3, 1.5, 'ember')}
      {box(18, 26, 24, 3, 1.5, 'cool')}
      {box(18, 32, 12, 2, 1, 'mid')}
      <path d="M5 43h54l-4 7H9z" className="fill-art-light" />
      <path d="M26 43h12l-1 3H27z" className="fill-art-mid" />
    </>
  ),
  phone: () => (
    <>
      {box(19, 5, 26, 54, 6, 'dark')}
      {box(22, 9, 20, 46, 3, 'screen')}
      {dot(32, 24, 6, 'ember')}
      {box(26, 36, 12, 3, 1.5, 'cool')}
      {box(26, 42, 8, 3, 1.5, 'cool')}
      {box(29, 11, 6, 2, 1, 'mid')}
    </>
  ),
  tablet: () => (
    <>
      {box(8, 12, 48, 40, 5, 'dark')}
      {box(12, 16, 40, 32, 2, 'screen')}
      {box(16, 20, 14, 11, 2, 'ember')}
      {box(33, 20, 15, 11, 2, 'cool')}
      {box(16, 34, 32, 10, 2, 'mid')}
    </>
  ),
  watch: () => (
    <>
      {box(23, 4, 18, 56, 5, 'mid')}
      {box(17, 16, 30, 32, 9, 'dark')}
      {box(20, 19, 24, 26, 6, 'screen')}
      <path
        d="M32 25v7l5 3"
        fill="none"
        strokeWidth="3"
        strokeLinecap="round"
        className="stroke-primary"
      />
    </>
  ),
  tv: () => (
    <>
      {box(4, 12, 56, 35, 3, 'dark')}
      {box(7, 15, 50, 29, 1, 'screen')}
      <path d="M7 44v-9l13-10 11 9 9-6 17 12v4z" className="fill-art-cool" />
      {dot(45, 23, 4, 'ember')}
      {box(29, 46, 6, 5, 0, 'mid')}
      {box(18, 50, 28, 3, 1.5, 'mid')}
    </>
  ),
  speaker: () => (
    <>
      {box(16, 8, 32, 48, 14, 'dark')}
      <path
        d="M20 26h24M20 33h24M20 40h24"
        strokeWidth="2"
        strokeDasharray="2 3"
        className="stroke-art-mid"
      />
      <ellipse cx="32" cy="15" rx="10" ry="4" className="fill-art-cool" />
    </>
  ),
  console: () => (
    <>
      <path
        d="M18 20h28c9 0 13 26 7 28-5 2-8-8-13-8H24c-5 0-8 10-13 8-6-2-2-28 7-28z"
        className="fill-art-dark"
      />
      {box(17, 29, 11, 3.5, 1, 'light')}
      {box(20.7, 25.3, 3.5, 11, 1, 'light')}
      {dot(42, 27, 2.4, 'ember')}
      {dot(47, 31, 2.4, 'cool')}
      {dot(42, 35, 2.4, 'mid')}
    </>
  ),
  camera: () => (
    <>
      {dot(32, 25, 18, 'light')}
      {dot(32, 25, 11, 'dark')}
      {dot(32, 25, 6, 'cool')}
      {dot(34, 23, 2, 'light')}
      <path d="M27 42h10l2 8H25z" className="fill-art-mid" />
      {box(18, 50, 28, 6, 3, 'light')}
      {dot(45, 14, 2, 'ember')}
    </>
  ),
  doorbell: () => (
    <>
      {box(20, 6, 24, 52, 8, 'dark')}
      {dot(32, 20, 7, 'screen')}
      {dot(32, 20, 3.5, 'cool')}
      {dot(32, 43, 7, 'mid')}
      {dot(32, 43, 4.5, 'ember')}
    </>
  ),
  printer: () => (
    <>
      {box(18, 8, 28, 16, 2, 'light')}
      {box(8, 22, 48, 24, 5, 'dark')}
      {box(16, 36, 32, 20, 2, 'light')}
      {box(21, 42, 20, 2, 1, 'mid')}
      {box(21, 47, 14, 2, 1, 'mid')}
      {dot(48, 29, 1.8, 'ember')}
    </>
  ),
  plug: () => (
    <>
      {box(14, 10, 36, 40, 10, 'light')}
      {dot(32, 30, 12, 'mid')}
      {dot(27, 30, 2.2, 'dark')}
      {dot(37, 30, 2.2, 'dark')}
      {box(26, 50, 4, 8, 1, 'dark')}
      {box(34, 50, 4, 8, 1, 'dark')}
    </>
  ),
  thermostat: () => (
    <>
      {dot(32, 32, 25, 'light')}
      {dot(32, 32, 19, 'screen')}
      <path
        d="M20 40a14 14 0 1 1 24 0"
        fill="none"
        strokeWidth="3"
        strokeLinecap="round"
        className="stroke-primary"
      />
      {dot(32, 32, 3, 'light')}
      <path d="M32 32l7-6" strokeWidth="2.5" strokeLinecap="round" className="stroke-art-light" />
    </>
  ),
  vacuum: () => (
    <>
      {dot(32, 32, 25, 'dark')}
      {dot(32, 32, 20, 'mid')}
      {dot(32, 27, 7, 'light')}
      {dot(32, 27, 3, 'ember')}
      {box(20, 48, 24, 3, 1.5, 'dark')}
    </>
  ),
  internet: () => (
    <>
      {dot(32, 32, 24, 'cool')}
      <path
        d="M8 32h48M32 8c13 12 13 36 0 48M32 8c-13 12-13 36 0 48M13 19h38M13 45h38"
        fill="none"
        strokeWidth="2"
        className="stroke-art-light"
      />
    </>
  ),
  // Nothing says what it is: a plain box, on purpose unlike any of the others.
  unknown: () => (
    <>
      {box(12, 18, 40, 30, 7, 'mid')}
      {box(12, 18, 40, 22, 7, 'light')}
      {box(22, 27, 20, 4, 2, 'mid')}
      {dot(44, 44, 1.8, 'dark')}
    </>
  ),
};

export function DeviceArt({ kind, className }: { kind: ArtKind; className?: string }) {
  return (
    <svg
      data-art={kind}
      viewBox="0 0 64 64"
      aria-hidden="true"
      focusable="false"
      className={cn('shrink-0', className)}
    >
      {ART[kind]()}
    </svg>
  );
}

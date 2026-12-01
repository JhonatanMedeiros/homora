import type { DeviceHost, DeviceUsage } from '@homora/device-contract';

/** From this share of use on, a meter asks for attention. */
export const HIGH_USE = 90;

export type Meter = {
  kind: 'cpu' | 'memory' | 'disk';
  /** Whole percent, from 0 to 100. */
  percent: number;
  high: boolean;
  /** Bytes, for memory and disk. */
  usage: DeviceUsage | null;
};

const meter = (kind: Meter['kind'], share: number, usage: DeviceUsage | null): Meter => {
  const percent = Math.min(100, Math.round(share * 100));
  return { kind, percent, high: percent >= HIGH_USE, usage };
};

/** Only what is known: a missing value has no meter, never an empty one. */
export const meters = ({ cpu, memory, disk }: DeviceHost): Meter[] => [
  ...(cpu === null ? [] : [meter('cpu', cpu, null)]),
  ...(memory ? [meter('memory', memory.used / memory.total, memory)] : []),
  ...(disk ? [meter('disk', disk.used / disk.total, disk)] : []),
];

const UNITS = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];

/** A size in binary steps, with one decimal below ten. */
export function size(bytes: number, locale: string): string {
  const step = Math.min(UNITS.length - 1, Math.max(0, Math.floor(Math.log2(bytes || 1) / 10)));
  const value = bytes / 1024 ** step;
  const text = new Intl.NumberFormat(locale, { maximumFractionDigits: value < 10 ? 1 : 0 });
  return `${text.format(value)} ${UNITS[step]}`;
}

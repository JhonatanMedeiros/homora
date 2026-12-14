export { isPlaygroundMode } from '@/lib/runtime-mode';

/** A positive whole number from the URL, or null. */
export function routeId(value: string | undefined): number | null {
  const number = Number(value);
  return value && /^[1-9]\d*$/u.test(value) && Number.isSafeInteger(number) ? number : null;
}

import type { InventoryCategoryRef } from '@homora/contracts';
import type { AssetKind, AssetLifecycle, ReviewState, WarrantyState } from '@homora/shared';
import { formatNumber, getLocale, hasMessage, t } from '@/i18n';

/** Starter categories are named by the interface until someone renames them. */
export function categoryName({ name, key }: Pick<InventoryCategoryRef, 'name' | 'key'>) {
  if (name) return name;
  const message = `inventory.category.${key}`;
  return hasMessage(message) ? t(message) : String(key);
}

export function fieldLabel({ label, key }: { label: string; key: string }) {
  if (label) return label;
  const message = `inventory.field.${key}`;
  return hasMessage(message) ? t(message) : key;
}

export const kindName = (kind: AssetKind) => t(`inventory.kind.${kind}`);
export const lifecycleName = (value: AssetLifecycle) => t(`inventory.lifecycle.${value}`);
export const warrantyName = (value: WarrantyState) => t(`inventory.warranty.${value}`);
export const reviewName = (value: ReviewState) => t(`inventory.review.${value}`);

/** A date with no time or zone, shown without shifting it across one. */
export const formatDay = (date: string) =>
  new Intl.DateTimeFormat(getLocale(), { dateStyle: 'medium', timeZone: 'UTC' }).format(
    new Date(`${date}T00:00:00Z`),
  );

const pad = (value: number) => String(value).padStart(2, '0');

/** The viewer's calendar date, which decides what has expired or is due. */
export function localToday(now = new Date()) {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export const formatMoney = (amount: string | number, currency: string) =>
  formatNumber(Number(amount), { style: 'currency', currency });

export const currencyOptions = () =>
  Intl.supportedValuesOf('currency').map((code) => ({ value: code, label: code }));

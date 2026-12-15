/** Fields the inventory routes share. Records are addressed by their opaque `uid`. */
import { z } from 'zod';
import { INVENTORY_LIMITS, isDateOnly } from '@homora/shared';

export const inventoryUid = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/u);
export const uidParams = z.strictObject({ uid: inventoryUid });
export const recordVersion = z.number().int().safe().positive();
export const dateOnly = z.string().refine(isDateOnly, 'invalid date');
export const shortText = z.string().trim().max(INVENTORY_LIMITS.text);
export const requiredName = z.string().trim().min(1).max(INVENTORY_LIMITS.name);
export const longText = z.string().max(INVENTORY_LIMITS.notes);

/** A record that does not exist is answered like an unknown id. */
export const inventoryNotFound = {
  invalidParams: { status: 404, code: 'inventory-not-found' },
} as const;

export const inventoryRef = z.object({ uid: z.string(), name: z.string() });
export type InventoryRef = z.output<typeof inventoryRef>;

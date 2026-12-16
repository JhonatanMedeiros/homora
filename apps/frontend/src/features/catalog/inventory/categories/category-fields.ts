import type { CategoryField } from '@homora/shared';
import { fieldLabel } from '../labels';

/** One field per line as `Name` or `Name (unit)`, which keeps the editor a plain text box. */
export function fieldsText(fields: readonly CategoryField[]) {
  return fields
    .map((field) => (field.unit ? `${fieldLabel(field)} (${field.unit})` : fieldLabel(field)))
    .join('\n');
}

export function fieldsFrom(text: string, previous: readonly CategoryField[]): CategoryField[] {
  const known = new Map(previous.map((field) => [fieldLabel(field).toLowerCase(), field]));
  const used = new Set(previous.map((field) => field.key));
  let next = 1;
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const unit = /\(([^()]*)\)$/u.exec(line);
      const label = (unit ? line.slice(0, unit.index) : line).trim().slice(0, 60);
      const old = known.get(label.toLowerCase());
      // A field keeps its identity while its name is unchanged, so recorded values stay attached.
      if (old) return { key: old.key, label: old.label, unit: (unit?.[1] ?? '').trim() };
      while (used.has(`field-${next}`)) next++;
      used.add(`field-${next}`);
      return { key: `field-${next}`, label, unit: (unit?.[1] ?? '').trim().slice(0, 20) };
    });
}

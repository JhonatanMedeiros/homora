import type { ReactNode } from 'react';
import { Checkbox } from '@homora/ui/checkbox';
import { Label } from '@homora/ui/label';

/** A checkbox inside its label, so the whole line is the target on a touch screen. */
export function CheckboxLabel({
  id,
  checked,
  disabled,
  onChange,
  children,
}: {
  id: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
  children: ReactNode;
}) {
  return (
    <Label htmlFor={id} className="min-w-0 leading-snug break-words pointer-coarse:min-h-11">
      <Checkbox
        id={id}
        checked={checked}
        disabled={disabled}
        onCheckedChange={(next) => onChange(next === true)}
      />
      <span className="min-w-0">{children}</span>
    </Label>
  );
}

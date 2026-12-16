import { Input } from '@homora/ui/input';
import { Label } from '@homora/ui/label';
import { t } from '@/i18n';

type Props = {
  id: string;
  value: string;
  /** Why this name cannot be used, or empty. */
  problem: string;
  onChange: (value: string) => void;
};

export function ThemeNameField({ id, value, problem, onChange }: Props) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{t('themes.name')}</Label>
      <Input
        id={id}
        value={value}
        maxLength={40}
        autoComplete="off"
        aria-invalid={Boolean(problem)}
        aria-describedby={`${id}-problem`}
        onChange={(event) => onChange(event.target.value)}
      />
      <p id={`${id}-problem`} role="status" className="text-sm text-destructive">
        {problem}
      </p>
    </div>
  );
}

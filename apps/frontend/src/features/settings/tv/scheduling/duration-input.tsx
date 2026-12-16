import { useState } from 'react';
import { Input } from '@homora/ui/input';
import { clampSeconds } from '@/features/workspace/tv/playback/index';
import { DURATION_MAX, DURATION_MIN } from '@/features/workspace/tv/profiles/index';

type Props = {
  id?: string;
  label: string;
  /** Null follows the profile's default, shown as the placeholder. */
  value: number | null;
  placeholder?: number;
  onChange: (seconds: number | null) => void;
};

/** Seconds on screen. Typing is left alone until the field is left, then kept within bounds. */
export function DurationInput({ id, label, value, placeholder, onChange }: Props) {
  const [typed, setTyped] = useState<string | null>(null);
  const commit = () => {
    if (typed === null) return;
    setTyped(null);
    const seconds = typed.trim() === '' ? null : clampSeconds(Number(typed));
    if (seconds !== null || placeholder !== undefined) onChange(seconds);
  };
  return (
    <Input
      id={id}
      type="number"
      inputMode="numeric"
      className="w-24"
      aria-label={label}
      min={DURATION_MIN}
      max={DURATION_MAX}
      placeholder={placeholder === undefined ? undefined : String(placeholder)}
      value={typed ?? value ?? ''}
      onChange={(event) => setTyped(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === 'Enter') commit();
      }}
    />
  );
}

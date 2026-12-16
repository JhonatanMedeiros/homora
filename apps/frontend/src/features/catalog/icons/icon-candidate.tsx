import { Label } from '@homora/ui/label';
import type { IconCandidate } from '@homora/shared';
import { Checkbox } from '@homora/ui/checkbox';
import { Input } from '@homora/ui/input';
import { t } from '@/i18n';
import type { Choice } from './batch-choices';

/** One file of a batch: what it would be, and whether to keep it. */
export function IconCandidateRow({
  candidate,
  choice,
  problem,
  onChange,
}: {
  candidate: IconCandidate;
  choice: Choice;
  problem: 'empty' | 'taken' | null;
  onChange: (choice: Choice) => void;
}) {
  const rejected = candidate.status === 'rejected';
  const reused = candidate.status === 'duplicate' && candidate.existing !== undefined;
  const id = `icon-candidate-${candidate.key}`;
  return (
    <li className="flex items-start gap-3 rounded-md border p-2">
      <Label className="grid size-10 shrink-0 cursor-pointer place-items-center pointer-coarse:size-11">
        <Checkbox
          id={id}
          checked={choice.chosen}
          disabled={rejected}
          aria-label={t('iconLibrary.choose', { name: candidate.name })}
          onCheckedChange={(checked) => onChange({ ...choice, chosen: checked === true })}
        />
      </Label>
      {/* A mid tone, so very dark and very light pictures can both be judged. */}
      <span className="grid size-10 shrink-0 place-items-center rounded-md bg-muted-foreground/40">
        {candidate.preview && (
          <img src={candidate.preview} alt="" className="size-8 object-contain" />
        )}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        {rejected || reused ? (
          <span className="truncate text-sm font-medium">{candidate.name}</span>
        ) : (
          <Input
            value={choice.name}
            maxLength={60}
            aria-label={t('iconLibrary.nameOf', { name: candidate.name })}
            aria-invalid={problem !== null}
            aria-describedby={`${id}-note`}
            onChange={(event) => onChange({ ...choice, name: event.target.value })}
          />
        )}
        <span
          id={`${id}-note`}
          className={
            problem || rejected ? 'text-xs text-destructive' : 'text-xs text-muted-foreground'
          }
        >
          {rejected
            ? t(`iconLibrary.reason.${candidate.reason ?? 'invalid'}`)
            : problem
              ? t(`iconLibrary.problem.${problem}`)
              : t(`iconLibrary.status.${candidate.status}`, {
                  name: candidate.existing?.name ?? candidate.name,
                })}
        </span>
      </div>
    </li>
  );
}

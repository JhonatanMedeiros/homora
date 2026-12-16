import { sameIconName, type IconCandidate, type IconView } from '@homora/shared';

export type Choice = { chosen: boolean; name: string };

/** New pictures start chosen; repeated and clashing ones wait for a decision. */
export const initialChoices = (candidates: readonly IconCandidate[]) =>
  new Map<string, Choice>(
    candidates.map(({ key, name, status }) => [key, { chosen: status === 'valid', name }]),
  );

/** A new picture cannot take a name in use; a repeated one reuses the icon that has it. */
export function nameProblem(
  candidate: IconCandidate,
  choices: ReadonlyMap<string, Choice>,
  candidates: readonly IconCandidate[],
  icons: readonly IconView[],
): 'empty' | 'taken' | null {
  const choice = choices.get(candidate.key);
  if (!choice?.chosen || (candidate.status === 'duplicate' && candidate.existing)) return null;
  if (!choice.name.trim()) return 'empty';
  if (icons.some((icon) => sameIconName(icon.name, choice.name.trim()))) return 'taken';
  const earlier = candidates.slice(0, candidates.indexOf(candidate)).some((other) => {
    const value = choices.get(other.key);
    return (
      other.preview !== candidate.preview &&
      value?.chosen &&
      sameIconName(value.name.trim(), choice.name.trim())
    );
  });
  return earlier ? 'taken' : null;
}

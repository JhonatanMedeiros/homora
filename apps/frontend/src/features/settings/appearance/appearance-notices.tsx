import { TriangleAlert } from 'lucide-react';
import type { ContrastProblem } from '@homora/shared';
import { Alert, AlertDescription, AlertTitle } from '@homora/ui/alert';
import { t, type MessageKey } from '@/i18n/index';
import { FormError } from '@/components/form-error';

/** One decimal, rounded down, so a failing ratio never reads as exactly the minimum. */
const ratioText = (value: number) => (Math.floor(value * 10) / 10).toFixed(1);

function problemText(problem: ContrastProblem) {
  return t(`appearance.problem.${problem.code}` as MessageKey, {
    ratio: ratioText(problem.ratio),
    required: String(problem.required),
    surface: t(`appearance.surface.${problem.on}` as MessageKey),
    theme: t(`appearance.theme.${problem.theme}` as MessageKey),
  });
}

/** Why the colors cannot be saved yet: each pairing that is too hard to read, or a refusal. */
export function ContrastProblems({
  problems,
  error,
}: {
  problems: ContrastProblem[];
  error?: string;
}) {
  const refusal = <FormError className="px-4 pt-4 empty:hidden">{error}</FormError>;
  if (problems.length === 0) return refusal;
  return (
    <>
      <div className="p-4">
        <Alert variant="destructive">
          <TriangleAlert aria-hidden="true" />
          <AlertTitle>{t('appearance.contrastTitle')}</AlertTitle>
          <AlertDescription>
            <ul className="flex list-disc flex-col gap-1 pl-4">
              {problems.map((problem) => (
                <li key={`${problem.code}-${problem.theme}-${problem.on}`}>
                  {problemText(problem)}
                </li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      </div>
      {refusal}
    </>
  );
}

export function AppearanceLoadFailed() {
  return (
    <div className="p-4">
      <Alert variant="destructive">
        <TriangleAlert aria-hidden="true" />
        <AlertDescription>{t('appearance.loadFailed')}</AlertDescription>
      </Alert>
    </div>
  );
}

import type { IncidentPhase } from '@homora/shared';
import { Badge } from '@homora/ui/badge';
import { t } from '@/i18n';

const VARIANT = {
  investigating: 'destructive',
  identified: 'warning',
  monitoring: 'secondary',
  resolved: 'success',
} as const;

/** The phase of an update; the colour repeats the word, it never replaces it. */
export function PhaseBadge({ phase }: { phase: IncidentPhase }) {
  return <Badge variant={VARIANT[phase]}>{t(`incident.phase.${phase}`)}</Badge>;
}

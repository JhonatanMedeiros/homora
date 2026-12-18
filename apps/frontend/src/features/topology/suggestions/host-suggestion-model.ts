import type { HostLink } from '@homora/shared';
import type { GuestType } from '@homora/integrations';
import type { SuggestionEvidence } from '@homora/contracts';
import { t } from '@/i18n/index';

export type { SuggestionEvidence };

/** The sentence shown for one piece of evidence, including which card address matched. */
export function evidenceText(item: SuggestionEvidence): string {
  const source =
    item.origin?.kind === 'url'
      ? t('hosts.evidence.source.url')
      : item.origin?.kind === 'link'
        ? t('hosts.evidence.source.link', { name: item.origin.label })
        : '';
  return t(`hosts.evidence.${item.kind}`, { address: item.address ?? '', source });
}

export type SuggestionCandidate = {
  host: HostLink;
  name: string;
  status: string;
  strength: 'strong' | 'medium';
  evidence: SuggestionEvidence[];
  ambiguous: boolean;
};

export type CardSuggestion = { serviceId: number; candidates: SuggestionCandidate[] };
export type SuggestionDecision =
  | { kind: 'accepted'; candidate: SuggestionCandidate }
  | { kind: 'dismissed'; candidate: SuggestionCandidate };

export type { GuestType };

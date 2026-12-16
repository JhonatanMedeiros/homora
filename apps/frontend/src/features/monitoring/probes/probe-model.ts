import type { Probe, ProbeInput } from '@homora/shared';

/**
 * The web form body. The reference flag stays off `ProbeInput`, so an agent proposal cannot
 * mark or clear one (ADR 0059).
 */
export type ProbeSave = ProbeInput & { connectivityReference?: boolean };

/** What the dialog starts from: a stored probe, an example, or nothing. */
export type ProbeDraft = ProbeInput & {
  id?: number;
  isPublic?: boolean;
  connectivityReference?: boolean;
  /** A remote agent's monitor: only its name and public flag are edited here (ADR 0045). */
  agent?: Probe['agent'];
};

export const probeTemplates: { id: 'wan' | 'dns' | 'tcp'; draft: ProbeInput }[] = [
  { id: 'wan', draft: { name: '', address: 'http://1.1.1.1', checkType: 'ping' } },
  {
    id: 'dns',
    draft: { name: '', address: 'http://router.lan', checkType: 'dns', allowPrivate: true },
  },
  {
    id: 'tcp',
    draft: { name: '', address: 'http://nas.lan:22', checkType: 'tcp', allowPrivate: true },
  },
];

/** The form starts from the stored probe as it is. */
export const draftOf = (probe: Probe): ProbeDraft => probe;

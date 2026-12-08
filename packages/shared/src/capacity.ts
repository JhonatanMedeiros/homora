/** Portable settings contain no connection identifiers, credentials, observations or incidents. */
export type PortableCapacity = {
  source: { kind: 'agent' | 'integration-host'; name: string; type?: string };
  resourceKey: string;
  resourceName: string;
  metric: 'cpu' | 'memory' | 'disk';
  intervalMs: number;
  policy: {
    attention: number;
    critical: number;
    attentionRecovery: number;
    criticalRecovery: number;
    enterMs: number;
    recoverMs: number;
    intervalMs: number;
  } | null;
};

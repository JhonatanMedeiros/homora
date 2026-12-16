/** Operational memory: the causes, limits and pure rules shared by the API, MCP and the web. */
export const KNOWLEDGE_CAUSES = [
  'unknown',
  'storage',
  'network',
  'resources',
  'configuration',
  'update',
  'dependency',
  'certificate',
  'power',
  'hardware',
  'other',
] as const;
export type KnowledgeCause = (typeof KNOWLEDGE_CAUSES)[number];

export const RUN_RESULTS = ['helped', 'not-helped', 'inconclusive', 'abandoned'] as const;
export type RunResult = (typeof RUN_RESULTS)[number];

export const KNOWLEDGE_LIMITS = {
  solution: 4000,
  diagnosis: 4000,
  prevention: 4000,
  title: 120,
  purpose: 500,
  applicability: 1000,
  instructions: 20_000,
  steps: 50,
  stepTitle: 200,
  stepDetail: 2000,
  note: 2000,
  monitors: 100,
  search: 200,
} as const;

/** The recorded facts two incidents can share. */
export const SIMILARITY_MATCHES = [
  'monitor',
  'failure-class',
  'http-status',
  'host',
  'dependency',
] as const;
export type SimilarityMatch = (typeof SIMILARITY_MATCHES)[number];

export type RunbookStep = { id: string; title: string; detail: string };

/** What a runbook says; each saved change of it is a revision. */
export type RunbookContent = {
  title: string;
  purpose: string;
  applicability: string;
  /** Markdown, shown without raw HTML or remote embeds and never executed. */
  instructions: string;
  steps: RunbookStep[];
};

/** Every piece of free text in a runbook, for the checks applied to all of it. */
export const runbookTexts = (content: {
  title: string;
  purpose: string;
  applicability: string;
  instructions: string;
  steps: readonly { title: string; detail: string }[];
}) => [
  content.title,
  content.purpose,
  content.applicability,
  content.instructions,
  ...content.steps.flatMap((step) => [step.title, step.detail]),
];

const REFERENCE = /runbook:([A-Za-z0-9-]{1,64})/gu;

/** The other runbooks a runbook points at with `runbook:<uid>` links. */
export const runbookReferences = (content: Parameters<typeof runbookTexts>[0]) => [
  ...new Set(
    runbookTexts(content).flatMap((text) =>
      [...text.matchAll(REFERENCE)].map((found) => found[1]!),
    ),
  ),
];

/** Procedures nobody revised for this long are listed for review. */
export const RUNBOOK_REVIEW_DAYS = 180;
export const INSIGHT_WINDOWS = [7, 30, 90] as const;
export type InsightWindow = (typeof INSIGHT_WINDOWS)[number];

/**
 * The kind of failure a recorded reason stands for, comparable across monitors. Null when the
 * reason says nothing about the failure (a report typed by a person, or a reading that is not a
 * failure), so it never counts as a match.
 */
export function failureClass(reason: string, httpStatus: number | null): string | null {
  if (reason === 'manual') return null;
  if (httpStatus !== null && httpStatus >= 500) return 'server-error';
  if (httpStatus !== null && httpStatus >= 400) return 'client-error';
  switch (reason) {
    case 'no-response':
      return 'no-response';
    case 'unexpected-status':
    case 'error-status':
      return 'unexpected-status';
    case 'not-found':
      return 'client-error';
    case 'content-mismatch':
      return 'content-mismatch';
    case 'cert-expired':
    case 'cert-invalid':
      return 'certificate';
    case 'destination-blocked':
      return 'destination-blocked';
    case 'connectivity-lost':
      return null;
    case 'heartbeat-missed':
    case 'heartbeat-failed':
    case 'heartbeat-runtime':
      return reason;
    default:
      return null;
  }
}

/**
 * Shapes that are almost certainly a credential. It favours missing a secret over refusing
 * ordinary prose, so a clean result is no guarantee: the screens still warn not to paste secrets.
 * Placeholders such as `<token>`, `$TOKEN`, `${TOKEN}` or `****` are not credentials.
 */
const CREDENTIAL_PATTERNS: readonly RegExp[] = [
  /-----BEGIN [A-Z ]*PRIVATE KEY-----(?:[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----)?/u,
  /\bAKIA[0-9A-Z]{16}\b/u,
  /\bgh[pousr]_[A-Za-z0-9]{36,}\b/u,
  /\bgithub_pat_[A-Za-z0-9_]{40,}\b/u,
  /\bsk-[A-Za-z0-9_-]{32,}\b/u,
  /\bxox[abprs]-[A-Za-z0-9-]{20,}\b/u,
  /\beyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/u,
  /\bBearer\s+(?=[A-Za-z0-9._~+/=-]*\d)[A-Za-z0-9._~+/=-]{20,}/iu,
  /\b[a-z][a-z0-9+.-]*:\/\/[^\s/:@"'<>]+:(?![<$*{])[^\s/@"'<>]{3,}@/iu,
  /\b(?:password|passwd|pwd|secret|api[_-]?key|access[_-]?token|client[_-]?secret|token)\b["']?\s*[:=]\s*["']?(?![<$*{%[])(?=[^\s"']*\d)(?=[^\s"']*[A-Za-z])[^\s"']{8,}/iu,
];

export const containsCredential = (text: string) =>
  CREDENTIAL_PATTERNS.some((pattern) => pattern.test(text));

/** Masks what `containsCredential` finds, for text leaving Homora. */
export const redactCredentials = (text: string) =>
  CREDENTIAL_PATTERNS.reduce(
    (value, pattern) => value.replace(new RegExp(pattern, `${pattern.flags}g`), '[redacted]'),
    text,
  );

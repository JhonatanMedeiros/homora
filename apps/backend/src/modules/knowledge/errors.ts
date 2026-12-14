import type { ErrorCode } from '../../core/http/index.js';

type KnowledgeErrorCode = Extract<
  ErrorCode,
  | 'knowledge-not-found'
  | 'knowledge-conflict'
  | 'knowledge-secret'
  | 'resolution-exists'
  | 'incident-not-resolved'
  | 'incident-not-found'
  | 'service-not-found'
  | 'runbook-archived'
  | 'runbook-referenced'
  | 'run-finished'
  | 'run-active'
  | 'invalid-data'
>;

const STATUS: Record<KnowledgeErrorCode, number> = {
  'knowledge-not-found': 404,
  'incident-not-found': 404,
  'service-not-found': 404,
  'knowledge-secret': 400,
  'invalid-data': 400,
  'knowledge-conflict': 409,
  'resolution-exists': 409,
  'incident-not-resolved': 409,
  'runbook-archived': 409,
  'runbook-referenced': 409,
  'run-finished': 409,
  'run-active': 409,
};

/** A refusal the person can act on; anything else is an internal error. */
export class KnowledgeError extends Error {
  readonly code: KnowledgeErrorCode;
  readonly status: number;
  constructor(code: KnowledgeErrorCode) {
    super(code);
    this.name = 'KnowledgeError';
    this.code = code;
    this.status = STATUS[code];
  }
}

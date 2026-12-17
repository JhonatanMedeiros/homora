import {
  MAX_TRANSFER_CHARS,
  TRANSFER_SOURCES,
  type ImportIssue,
  type ImportPlan,
  type IssueCode,
  type TransferSource,
} from '@homora/shared';

export type { IssueCode, ImportIssue as Issue, TransferSource as Source };
export type Plan = ImportPlan;
export type { ImportPreview as Preview } from '@homora/contracts';

export { fitsTransfer } from '@homora/shared';
export const MAX_FILE_BYTES = MAX_TRANSFER_CHARS;
export const SOURCES: TransferSource[] = [...TRANSFER_SOURCES];

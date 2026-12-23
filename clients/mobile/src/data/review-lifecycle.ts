import type { Connection } from './api';
import { revokeReview } from './review-api';
import { forgetReviewCredential, loadReviewCredential } from './review-credential';

/** Do not discard a pairing while a live review credential might still be usable. */
export async function revokeRemovedReviewCredentials(previous: readonly Connection[], next: readonly Connection[]) {
  for (const connection of previous) {
    if (next.some((item) => item.id === connection.id)) continue;
    // oxlint-disable-next-line eslint/no-await-in-loop -- revoke each removed pairing before discarding it
    const token = await loadReviewCredential(connection.id, connection.url);
    if (!token) continue;
    // oxlint-disable-next-line eslint/no-await-in-loop -- the server must confirm revocation before local removal
    const result = await revokeReview(connection, token);
    if (!result.ok && !result.revoked) throw new Error('Review credential could not be revoked');
    // oxlint-disable-next-line eslint/no-await-in-loop -- erase the corresponding local credential only after revocation
    await forgetReviewCredential(connection.id);
  }
}

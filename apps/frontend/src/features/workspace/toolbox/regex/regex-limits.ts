/** Caps shared by the page and the worker. Matching itself stays in the worker. */
export const REGEX_MAX_PATTERN = 2_000;
export const REGEX_MAX_TEXT = 100_000;
export const REGEX_MAX_REPLACEMENT = 10_000;
export const REGEX_MAX_MATCHES = 1_000;
export const REGEX_MAX_OUTPUT = 200_000;
/** The search stops at this age. The worker is discarded if it has not answered. */
export const REGEX_TIMEOUT_MS = 200;

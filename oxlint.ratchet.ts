// Rules that still fail are warnings. `pnpm lint` hides them, and scripts/ci/lint-ratchet.mjs
// fails when one file gains a warning for a rule, even if another file loses one. Remove an entry
// once the code is clean.
export const ratchet = {
  'eslint/no-await-in-loop': 'warn',
  // Counts runtime dependencies only: a type import adds no coupling at run time.
  'import/max-dependencies': ['warn', { max: 10, ignoreTypeImports: true }],
};

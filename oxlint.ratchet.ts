// Rules that still fail are warnings. `pnpm lint` hides them, and scripts/ci/lint-ratchet.mjs
// fails when one file gains a warning for a rule, even if another file loses one. Remove an entry
// once the code is clean.
export const ratchet = {
  'eslint/no-await-in-loop': 'warn',
  'vitest/require-to-throw-message': 'warn',
  'unicorn/consistent-function-scoping': 'warn',
  'import/max-dependencies': 'warn',
  'promise/always-return': 'warn',
  'vitest/valid-expect': 'warn',
  'eslint/no-shadow': 'warn',
  'eslint/no-promise-executor-return': 'warn',
  'react/exhaustive-effect-dependencies': 'warn',
  'react/set-state-in-effect': 'warn',
  'eslint/no-inline-comments': 'warn',
  'vitest/no-conditional-expect': 'warn',
  'unicorn/prefer-event-target': 'warn',
  'eslint/eqeqeq': 'warn',
  'react/no-array-index-key': 'warn',
  'react/no-object-type-as-default-prop': 'warn',
  'eslint/max-depth': 'warn',
  'eslint/no-underscore-dangle': 'warn',
  'unicorn/no-useless-undefined': 'warn',
  'oxc/no-map-spread': 'warn',
  'unicorn/no-array-callback-reference': 'warn',
  'vitest/require-mock-type-parameters': 'warn',
  'unicorn/new-for-builtins': 'warn',
};

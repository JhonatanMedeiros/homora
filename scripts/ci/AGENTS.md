# CI scripts

Read [maintaining CI](../../docs/maintainers/ci.md) before changing these scripts or
`.github/workflows/ci.yml`.

- A step over budget means something got slower. Find it; do not raise the budget.
- The `main` ruleset requires only the `validate` job: new jobs must be listed in its `needs` and in
  its result check.
- Test selection narrows pull request feedback only. When a change can alter results without being
  imported by tests, add it to `FULL_TRIGGERS` and cover it in
  `scripts/test/select-tests.test.mjs`.

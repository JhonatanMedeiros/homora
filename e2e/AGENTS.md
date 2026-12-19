# End-to-end tests

Playwright tests that drive the `homora` Docker image. Read
[maintaining the end-to-end tests](../docs/maintainers/e2e.md) before changing them.

- Every test gets its own container through the `homora` fixture; never share state between tests.
- Find elements by role and accessible name. Do not add test identifiers to the product.
- No retries, sleeps, `networkidle` or wider timeouts to get a green run: wait for something
  observable, or find the cause.
- Accounts and addresses are synthetic. Never point a test at real infrastructure.
- Run: `bun run test:e2e:build` after changing application code, then `bun run test:e2e`.
- `ui-check/` is the on-demand UI check (`bun run ui:check`), not a test; only its measurements are
  tested, in `tests/ui-check-findings.spec.ts`.
- `screenshots/` retakes the documentation images (`e2e/screenshots/run.sh`), not a test; see
  [the screenshot guide](../docs/screenshots/README.md).

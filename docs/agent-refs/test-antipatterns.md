# Test anti-patterns

For contributors and coding agents. Behavior changes still need tests, including failure cases
where the [engineering standards](../standards.md#testing-and-documentation) require them. This page
is about which tests are worth keeping.

A useful test calls the real entry point, hardcodes the expected result, lives in the cheapest
layer that owns the behavior, and **fails when the change is reverted**. Check that last point.

## Avoid tests that

- Rebuild the production logic, or use it to compute the expected value.
- Assert nothing that can fail: `expect(true)`, a lone `toBeDefined()`, `expect(a || b)`, an
  unpinned `toThrow()`.
- Assert only on mock calls, values the mock supplied, or fixtures the test itself built.
- Promise a scenario in the name that the setup never exercises.
- Claim layout or pixel coverage from happy-dom, or assert on Tailwind class strings. Check visual
  behavior in a browser instead.
- Repeat one rule in every layer, language or widget instead of testing it where it lives.
- Pin constants, copy, translations, registry sizes or default lists with no behavior behind them.
- Test third-party behavior (Radix focus, Zod parsing, i18next interpolation).
- Reach into private state, or require exports that exist only for the test.
- Assert wall-clock time, or wait on real time or the network instead of a fake clock.

## Avoid mocks that

- Implement the behavior under test.
- Hide wrong tables, fields, filters or arguments. Prefer a temporary database.
- Contradict what the real producer returns.

Delete or rewrite a low-value test you have to touch, rather than bending it to pass. Rules for
isolation between test files are in the
[engineering standards](../standards.md#testing-and-documentation).

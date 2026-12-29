# Local widgets

Before creating or changing a widget, read [the creation guide](../../docs/create-widget.md),
[the catalog](../../docs/widget-catalog.md), [ADR 0019](../../docs/decisions/0019-widget-sdk.md) and
[ADR 0026](../../docs/decisions/0026-widget-modules.md). The `homora-widget` skill orders the steps.

- Scaffold with `bun run widget:create <type>` and check the generated registration.
- Definition, logic, messages, UI and tests stay in `src/widgets/<type>`. Use the registry and host
  context; no widget-specific branches in host routes, transfer, layout, gallery or dialog.
- External data: implement `WidgetSourceReader` in `source.ts`, register it in
  `src/source-registry.ts` and read it with `useWidgetHost().readSource(contract, params, signal)`.
  Add no widget-specific route or `WidgetHost` method.
- Compiled entries import neither React nor `@homora/ui`; UI entries are source-only and use shared
  primitives.
- Preserve stored configurations, portable exports and translations. New sources, permissions and
  sizes need their own approved scope.
- Every widget declares `fields`, what a person can hide, and applies `shownFields(config)` in its
  view. `fields: []` is a decision for a widget with nothing optional. Errors and stale or truncation
  notices are never fields; a published id is never renamed. See
  [the creation guide](../../docs/create-widget.md#information-a-person-can-hide).

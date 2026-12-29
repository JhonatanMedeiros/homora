# Create a local widget

Read [ADR 0026](decisions/0026-widget-modules.md), [ADR 0019](decisions/0019-widget-sdk.md), the [catalog](widget-catalog.md) and [engineering standards](standards.md) before starting. New sources, permissions and sizes require separate approved scope.

Run `bun run widget:create my-widget` with a unique lowercase, hyphenated type. The command creates a working example under `packages/widgets/src/widgets/my-widget` and registers its definition, messages and UI. The UI joins `packages/widgets/src/ui/registry.tsx`, which the web host imports as `@homora/widgets/ui-registry`. That file is source TSX and is not part of the React-free build. Existing `./name/ui` package exports stay so a direct import keeps working; mounting a widget does not require a new export. The command refuses an existing name; review all generated changes. No host route, transfer, planner, layout, dialog or gallery edits are needed.

- In `definition.ts`, implement versioned defaults and strict `parseConfig` validation; put pure logic alongside it. Compiled files cannot import React or `@homora/ui`.
- When portable configuration contains installation-local references, provide `portableConfig` to remove them. The host applies it on export and import, including edited files. The resulting unconfigured value must pass `parseConfig`; keep it usable until the user makes a new selection. Database backups retain the local configuration.
- In `ui/`, implement the view, editor and gallery using the host context and shared primitives. Set `category` (`'time' | 'monitoring' | 'feeds' | 'utilities'`; omitting it groups the widget under `other`) and optional `keywords` on `WidgetUI` for gallery filtering and search. The creation/editing dialog renders a live preview from `View` + `parse` automatically (`Preview` is optional for custom previews). Do not import the application, integrations or other widget modules. Move reusable pure utilities outside individual modules.
- Replace both English and Portuguese messages in `messages.en.ts` and `messages.pt-br.ts`. The generated registration merges them into the host resources.
- Extend the generated definition test and add UI tests for behavior, invalid configuration, accessibility and relevant edge cases. Preserve existing stored configurations and portable exports when changing a widget.

## Information a person can hide

Every widget declares `fields`: the pieces of information a person can leave out under **Information shown** in the
widget's dialog. It is required, so a new widget has to decide. See
[ADR 0086](decisions/0086-widget-shown-information.md).

```ts
// definition.ts
fields: [
  { id: 'wind', label: 'widgetField.weather.wind' },
  { id: 'forecast', label: 'widgetField.weather.forecast' },
],
```

```tsx
// ui/index.tsx
const shows = shownFields(config); // from '../../../ui/host.js'
return shows('wind') && <p>{data.wind}</p>;
```

- Declare what is optional: a detail, a secondary line, a chart, a group of counts. A list or chart that is the whole
  widget is not a field, and neither is a row's only name. With nothing optional, declare `fields: []`.
- Never make errors, stale-data warnings or truncation notices ("showing 5 of 12") hideable.
- Label each field with a message key, `widgetField.<widget>.<id>`, in `messages.en.ts` and `messages.pt-br.ts`.
- An id starts with a lowercase letter, has only letters, digits and hyphens, and is at most 40 characters. **Never
  rename or reuse a published id**: stored configurations hold the ids a person hid.
- `parseConfig` and `portableConfig` never see `hiddenFields`; `defineWidget` handles it around them. Nothing else in
  the widget validates or copies it.
- Information added later shows up by itself, because only hidden ids are stored.
- Drop what is hidden from the layout too, so no empty row, heading or separator is left behind.
- Test that hiding a field removes it and that the widget still reads well with every field hidden.

A Summary widget declares its fields in `packages/widgets/src/summary.ts`, with labels in
`summary-messages.*.ts`; its renderer receives `shows`.

Run the focused tests, `bun run check` and `bun run build`; validate the gallery and relevant layouts in a browser and record what was not verified. The scaffold is an internal example, not a plugin API or permission to add network access.

Page widgets can declare `sizes: ['normal', 'wide']` in their definition when approved for that scope; omitting it means normal only. The host owns the choice and persistence. Wide spans two columns in the strip from `sm` and renders as normal in the rail and on small screens, so every widget must remain usable at normal width.

On the Summary every widget is a cell of a 12-column grid. Declare `summary` (default and smallest width and height) when
the general default (4 or 8 columns by size, 2 rows, at least 3×1) does not fit. `summaryOnly` is for widgets over the
Home's own data, which the application draws: add its renderer to `summaryRenderers` (a test requires one) and its
choices to `summaryOptions`; see [ADR 0033](decisions/0033-summary-widgets.md).

Internal monitoring sources are registered by contract and version, require no connection, and are portable. See [ADR 0027](decisions/0027-widget-internal-monitoring.md) for the three contracts, limits, stale data and privacy. The host reads them; a widget must not access monitoring infrastructure directly. MON presentations remain separate work.

For approved external-source widgets, implement a `WidgetSourceReader` in `source.ts`, register it in `packages/widgets/src/source-registry.ts`, and read it from `ui/` via `useWidgetHost().readSource(contract, params, signal)`. The backend host (`GET /api/widget-sources/:contract`) injects the restricted `context.fetch` transport (`network-policy.ts`) and owns caching, deduplication, and stale-cache fallback without widget-specific routes. A connection-bound query is allowed only when separately approved and registered by the integration: `context.readIntegration(connectionId, operation, params)` must use a fixed, validated operation and the existing saved connection; never put credentials or arbitrary URLs in widget config. See [ADR 0019](decisions/0019-widget-sdk.md#bounded-connected-widget-queries-315).

Keep widget-specific source, parser, config, and UI tests inside `packages/widgets/src/widgets/<type>/` (e.g. `definition.test.ts`, `source.test.ts`, `ui/index.test.tsx`). Host tests in `apps/backend` should only cover generic host infrastructure (auth, caching, `network-policy.ts` enforcement, and `page_widgets` persistence/transfer).

- When invalid editor input must block submission, expose `canSubmit` on the UI module and reuse the definition’s `parseConfig` where applicable. The dialog suppresses save errors while this client validation fails; server validation remains authoritative.

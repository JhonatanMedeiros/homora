# Integrations

Before creating, changing or reviewing an integration, read
[the SDK guide](../../docs/adapters.md), [the reference](../../docs/integrations.md) and
[ADR 0011](../../docs/decisions/0011-integration-sdk.md), then the closest existing integration
with its tests and fixtures. The `homora-integration` skill orders the steps.

- Keep service behavior, widgets, translations and fixtures in `src/integrations/<type>`; bundled
  brand assets go in `packages/icons`. Add no service-specific branch or import to the apps.
- Scaffold with `bun run integration:create`; run `bun run integration:catalog` after editing
  descriptors. Never edit generated files.
- A new generic host capability, network method or permission needs a separate design and review.
- Preserve type IDs, stored fields, least privilege and the restricted transport.
- Fixtures prove contract behavior, not compatibility: report live validation as pending unless it
  was performed.

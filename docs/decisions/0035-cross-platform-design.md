# ADR 0035: Share semantic colors across web and phone

**Status:** Accepted

## Context

The web interface and the Android phone app use the same visual identity but previously kept their
colors separately. The web uses shadcn, Radix and CSS; the phone renders native React Native views.
The phone remains an independently built read-only app as described in [ADR 0034](0034-device-apps.md).

## Decision

Maintain shared semantic color roles in `@homora/design-tokens`. Each color role records its OKLCH value; the generator creates the native sRGB representation.
Spacing, radii, control sizes, type roles and button variant names are shared as well. Generated CSS feeds the web theme; the phone imports native colors
through a pnpm workspace dependency. Existing web appearance overrides take precedence. The phone offers the light and dark
palettes, following the system or a choice ([ADR 0038](0038-phone-app-architecture.md)). The package participates in workspace builds and release versioning.

Keep the existing platform-specific component implementations: web primitives in `@homora/ui`
and phone primitives in `clients/mobile/src/ui.tsx`. Share further roles or components when there are
concrete consumers and validated platform behavior. Widget layouts are serialized independently and receive colors in the snapshot. Wear OS has its own native UI and does not consume the package.

## Alternatives and consequences

A universal component library could share more rendering code but would require migrating existing
web components and adopting another platform layer. A web view could reuse the browser interface but
would change the phone's native experience. Both add cost without a current need. With this decision,
changing a shared color requires regenerating the web and native outputs;
`packages/design-tokens/README.md` documents the workflow. The CSS generation check catches stale
output, but visual parity and device accessibility still require platform testing.

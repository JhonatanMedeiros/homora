# Shared design tokens

`tokens.json` is the source for the semantic colors, spacing, radii, control sizes and typography
roles shared by the web and Android phone. Colors are authored once in OKLCH; the generator produces
web CSS and sRGB hex for React Native, clipping out-of-gamut sRGB channels. The phone currently uses
only the dark palette. Exporting the light palette does not enable light mode in the phone app.

After editing, run `node packages/design-tokens/generate.mjs`. Commit both `tokens.css` and
`native.json` with the source. Script tests reject stale generated files. The web maps the generated
CSS to its existing semantic variables, retaining appearance overrides. Native consumers import
`nativeDark`, `nativeLight`, `layout` and the shared `ButtonVariant` type.

Web shadcn buttons and native buttons implement the same named variants (`default`, `destructive`,
`outline`, `secondary`, `ghost`, `link`). Their behavior and actual controls remain platform-specific;
the native button maintains a 48dp touch target. The native `Input` centralizes its text field style.
The phone uses Android's system fonts, while the web loads Geist: typography roles and sizes are
shared where consumed, not the font files. Web-only colors, sizing and spacing remain in platform
styles. Wear OS is a separate native client and does not consume this package.

Expo widget layouts serialize separately and cannot capture imported values. Every widget snapshot
receives the dark palette from the shared tokens; simple fallback colors allow old snapshots without
a palette to render until their next refresh. Preview images are static assets and must be refreshed
separately when appearance changes. Rebuild and visually check web and Android after design changes,
including light and dark web themes, touch targets, status labels and narrow layouts.

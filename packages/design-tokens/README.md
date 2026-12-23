# Shared design tokens

`tokens.json` is the source for the semantic colors, spacing, radii, control sizes and typography
roles shared by the web and Android phone. Colors are authored once in OKLCH; the generator produces
web CSS and sRGB hex for React Native, clipping out-of-gamut sRGB channels. The web reads `light`
and `dark`, while the Android phone and its widgets read the tactile `mobile.light` and
`mobile.dark` palettes (`mobileLight`, `mobileDark`, `MobileColors`) through its theme provider.

After editing, run `node packages/design-tokens/generate.mjs`. Commit both `tokens.css` and
`native.json` with the source. Script tests reject stale generated files. The web maps the generated
CSS to its existing semantic variables, retaining appearance overrides. Native consumers import
`mobileDark`, `mobileLight`, `layout` and the shared `ButtonVariant` type (`nativeDark` and
`nativeLight` stay exported for compatibility).

Web shadcn buttons and native buttons implement the same named variants (`default`, `destructive`,
`outline`, `secondary`, `ghost`, `link`). Their behavior and actual controls remain platform-specific;
the native button maintains a 48dp touch target. The native `Input` centralizes its text field style.
The phone and Wear OS bundle Nunito (display/headings), Plus Jakarta Sans (UI body) and JetBrains
Mono (hosts and latency), while the web loads Geist. Web-only colors, sizing and spacing remain in
platform styles. Wear OS is a separate native client and mirrors the mobile dark palette in its own
Compose theme and Tile.

Expo widget layouts serialize separately and cannot capture imported values. Every widget snapshot
receives both palettes from the shared tokens and picks one from the chosen theme and the home screen;
simple fallback colors allow old snapshots to render until their next refresh. Preview images are static assets and must be refreshed
separately when appearance changes. Rebuild and visually check web and Android after design changes,
including light and dark web themes, touch targets, status labels and narrow layouts.

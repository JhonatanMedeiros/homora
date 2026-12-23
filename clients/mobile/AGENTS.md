# Phone app

Expo SDK 58 app for Android. Its status token is read-only; a separate phone-only credential can
review supported agent proposals. Read [the apps guide](../README.md) and
[ADR 0038](../../docs/decisions/0038-phone-app-architecture.md) before changing it.

- The official Expo skills (`expo-overview`, `expo-router`, `expo-ui`, `expo-data-fetching`,
  `expo-module`, `expo-upgrade`) apply here. Where they differ from this repository, the repository
  wins:
  - Colors and layout roles come from `packages/design-tokens`, not from a design system in the app.
  - Do not run `@expo/agent-cli agents:setup`: it writes to the home folder and to `AGENTS.md`.
  - Add a dependency only when the app needs it, with `expo install` so the version matches the SDK,
    and say why in the pull request.
  - The app targets Android; advice for iOS, EAS and app stores does not apply.
  - Never send feedback to Expo or any other service without the user's approval.
- Connection secrets stay in `expo-secure-store`; never log them or put them in widget snapshots.
- Check: `bun run --filter homora-mobile test` and `bun run --filter homora-mobile type-check`.

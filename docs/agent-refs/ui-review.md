# UI review

What to check on a screen before calling it done. Colors, type and components are defined in
`DESIGN.md`; component and loading rules are in
[Interface (Frontend)](../standards.md#interface-frontend).

## The interface only says what it knows

- Never imply that Homora did, decided or observed something without data that shows it. Unknown is
  shown as unknown.
- While something is pending, describe the process. Keep result words ("saved", "online",
  "verified", "removed") for actual results.
- Say when data is stale, and when it was read.
- Copy is short and specific, without filler such as "please" or "simply".

## Behavior

- The main action is obvious, receives sensible default focus, submits with Enter and backs out with
  Escape. Cancel and Close look quiet, not destructive.
- A control matches its neighbors: same icons, order and submit behavior. If one must differ, say
  why, or fix both.
- Missing data offers the action that provides it. Errors the user must read or retry stay inline.

## Check in a browser

`bun run ui:check` renders the screens in each theme, width and language and lists what it can
measure; the `homora-ui-check` skill runs this review with it.

- Light and dark themes; a narrow phone screen and a wide one.
- Keyboard only, with visible focus; 44px touch targets. Grow them only on touch screens with
  `pointer-coarse:` (`min-h-11`, `min-w-11`), as `Button`, `Toggle`, `Select` and `Input` already do.
- Brazilian Portuguese, which runs longer than English.
- Reduced motion; status never shown by color alone.
- Loading, empty, error and stale states, with synthetic data.

## When the guides are silent

1. Follow the closest similar screen.
2. Look for a primitive in `packages/ui` that already covers the pattern.
3. For colors, use a token from `apps/frontend/src/style.css`; a new one needs light and dark values.
4. Otherwise, ask before inventing.

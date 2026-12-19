---
name: homora-ui-check
description: Check Homora screens in a real browser before calling a UI change done, in light and dark themes, on a 360 px phone and a wide screen, in English and Brazilian Portuguese, by keyboard, and in loading, empty and error states. Use after changing anything under apps/frontend or packages/ui, or when asked to review how a screen looks or behaves.
---

# Homora UI check

Read [the UI review](../../../docs/agent-refs/ui-review.md) first: it is the source of truth for
what a screen must do. This skill runs it against the screens. Colors, type and components are in
[DESIGN.md](../../../DESIGN.md).

## 1. Start Homora with synthetic data

```sh
bun run --bun playwright install chromium --only-shell   # once
bun run dev                                             # http://localhost:5173
```

`bun run dev` always uses `data/homora-dev.sqlite` (it ignores `HOMORA_DATABASE_PATH`). When it creates
that file, it fills it with synthetic services, hosts, incidents and maintenance; an existing one
keeps what it has. To start over, delete `data/homora-dev.sqlite`. Never point
the check at a real installation: it signs in and, on a local Homora without an account, creates
`ui-check@homora.test` (on any other address it stops instead). For another account, set `HOMORA_UI_CHECK_EMAIL` and
`HOMORA_UI_CHECK_PASSWORD`; never use or record a real credential.

## 2. Render every variant

```sh
bun run ui:check                                  # the main screens
bun run ui:check /manage/settings/home /account        # the screens you changed
bun run ui:check --url http://localhost:5174 /    # another port
```

Each route is rendered in 8 variants (English and Brazilian Portuguese, light and dark, 360 px phone
with touch and 1280 px desktop) with reduced motion. `e2e/ui-check/output/` gets a full-page
screenshot of each and `report.md`, which lists each problem once with the screens where it appears:

- `overflow`: the page scrolls sideways; names where the overflow starts.
- `small-target`: a touch target under 44 px on the phone. Links inside a sentence are exempt; a
  stretched link counts the card it covers.
- `unnamed-control`, `image-without-alt`: nothing for a screen reader to announce.
- Page errors, console errors and failed requests (HTTP 400 and above).
- `still loading after 10 s`: the screenshot shows the page as it was.

The command exits with 1 when anything is listed. The session is saved in `e2e/ui-check/.session/`
(ignored by git), because Homora limits sign-in to 10 attempts in 15 minutes; restarting `bun run dev`
resets the limit.

## 3. Read the screenshots

The report only catches what can be measured. Open the screenshots of the screens you changed and
check what it cannot: text cut off or wrapping badly in Portuguese, contrast and status shown by
color alone, alignment with the neighboring screens, copy that claims more than the data shows. In a
full-page screenshot, fixed elements (the bottom navigation on the phone) appear once, in the middle
of the page; that is the screenshot, not the layout.

Compare against `main` when the change is a redesign: run the check on both and look at the pairs.

## 4. Check by hand what a screenshot cannot show

- **Keyboard:** with the browser, Tab through the screen from the address bar. Every control is
  reached in reading order, focus is visible, Enter submits, Escape closes dialogs and menus, and
  focus returns to where it was.
- **States:** loading, empty, error and stale. Reach them with synthetic data or by stopping the
  backend; do not change the product to fake them.
- **Interactions:** open the dialogs, menus and forms you changed; the check renders pages as they
  load.

## 5. Report

Say which routes and variants were checked, the findings you fixed, the ones you left and why (a
finding outside the change is reported, not fixed in passing), and what you did not check. Attach
the before and after screenshots of visible changes to the pull request, which the `homora-pr`
skill opens.

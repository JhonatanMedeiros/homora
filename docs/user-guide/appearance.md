---
description: 'Theme Studio, light and dark modes, colors, backgrounds, custom CSS and safe mode.'
---

# Appearance and personalization

![Appearance settings](../screenshots/settings-appearance.png)

## Two kinds of settings

| Kind                      | Where it is saved | What it covers                                                                                                                 |
| ------------------------- | ----------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| **Per browser**           | The browser       | Light or dark mode, interface style, language, date and time, service layout, descriptions, uptime period, keyboard shortcuts. |
| **Shared by all devices** | The Homora server | Accent, page background, surfaces, borders, corners, spacing, cards, background image and custom CSS.                          |

Open **Account → Preferences** for everything saved in this browser. Open **Settings → Visual** for the look
shared by every device.

## Theme and language

- **Theme:** **Light**, **Dark**, **System** (follow the device; the default) or **Scheduled**, with the times at
  which light and dark start. Scheduled switching uses the clock and time zone of the browser, follows daylight
  saving, and catches up after the computer sleeps. The contrast button at the end of the rail (in the account menu
  on a phone) switches by hand: in System mode until the device changes, in Scheduled mode until the next scheduled
  switch. In Scheduled mode, the shortcut shows when the temporary theme ends and confirms the change with a brief
  notification. Use the shortcut again to resume the schedule early. Preferences shows the temporary theme while it
  is active.
- **Interface style:** Classic or Linear. Linear uses straighter corners and flatter surfaces in either theme; the choice is saved in this browser.
- **Motion:** **Default** follows the device. **Reduced** shows the resting frame of motion in this browser. Signing in lights the mark while the session is checked, then the frame arrives and the decorative windows on the summary light. That plays once each sign-in in this tab. The home is usable as soon as the session answers. Those windows are decoration and do not show whether a service is up.
- **Language:** English or Portuguese (Brazil), following your browser by default.
  Notifications use the language chosen for each channel.

![The dashboard in the light theme](../screenshots/dashboard-light.png)

## Date and time

**Account → Preferences** decides how this browser writes dates:

- **Date order:** **Auto** follows the language, or choose day/month/year, month/day/year or year-month-day. Month
  names stay in the interface language.
- **Hour format:** Auto, 12 or 24 hours.
- **Time zone:** the browser's own by default. The chosen zone applies to times, to the grouping of history by day and
  to the maintenance and heartbeat date fields.

Widgets, alert rules and heartbeats that have their own time zone keep it. The native date fields are drawn by the
browser, so their order does not change. Scheduled light and dark, TV schedules and the phone and watch apps follow the
device, and notifications are not affected.

## Theme Studio

![Theme Studio with its live preview](../screenshots/theme-studio.png)

Open it from **Settings → Visual** or from the command palette (`Ctrl/⌘ K`, **Open Theme Studio**). It edits
the look shared by all devices, with a live preview of your current page and of made-up examples (a busy grid,
widgets, an incident and an empty state), in light or dark, next to what is saved.

- **Colors:** accent (preset or HEX) and page background (preset or a two-color gradient for each theme).
- **Surfaces and shape:** surface tone, border strength, corner radius and spacing. Status colors, focus rings and
  the size of controls do not change. The Linear interface style keeps its own square corners.
- **Cards:** translucency, blur and blur strength.
- **Wallpaper:** upload, dimming and position. An upload stays aside until you save; if you never save it, it is
  removed after a day.
- **This browser only:** the light or dark mode, which applies at once and is not part of the draft.

Nothing is changed until **Save for every device**. **Undo** and **Redo** work on the draft, **Reset draft to
default** brings back the original look (still only as a draft), and closing with unsaved changes asks first. If
another device saved while you were editing, Homora keeps your draft and asks whether to keep it or load the newer
look. An unreadable combination cannot be saved; **Apply a readable adjustment** proposes the smallest fix.

## Theme catalog

The **Themes** section of the Theme Studio keeps the looks of this installation: its own look, the official themes
that ship with Homora and the themes you create or import. Nothing is fetched from the internet.

- Search by name, mark favorites (kept in this browser), **Apply** a theme to every device, or **Edit** one in the
  editor. A theme that is not in use can be edited without changing any screen.
- Official themes never change: duplicate one, or edit it while it is applied and **Save as new theme**.
- **Delete** asks what takes the place of a theme that is in use. Pictures are kept.
- While a theme is in use, saving the form under **Look for all devices** replaces it with the installation's own
  look. The theme stays in the catalog.

### Theme files

**Export** shows the exact contents of the file before you download it: appearance only, never services, addresses,
credentials, location or browser preferences. The wallpaper picture and custom CSS are included only if you tick
them. A theme file is not a backup.

**Import** reads a `.json` theme file of up to 4 MB and previews it in both themes. Nothing is applied: you get a
separate copy in the catalog, under another name if needed. A picture is decoded and re-encoded like any upload.

CSS from a theme file is treated as untrusted. It is shown as text, stored with the theme and **never runs** by
importing, previewing or applying. To use it, open **Review CSS**, compare it with your current custom CSS, tick the
consent box and activate it. This replaces the custom CSS of the whole installation; [safe mode](#safe-mode) still
works. CSS that breaks the [custom CSS rules](#custom-css) is left out.

## Appearance per page

In the Theme Studio, **What you are editing** also lists your pages. A page starts from the installation default or
from a saved theme, and keeps only the fields you change there; everything else keeps following its base, including
later edits to it. The list at the top shows each field, where its value comes from and a button to use the
inherited one again. **Copy from another page** takes another page's changes, and **Follow the installation again**
clears the page. Homora has no page duplication, so copying is how two pages get the same look.

A page's look applies to its Summary, Services and TV screens. Settings and every other screen keep the
installation's look. Renaming or reordering a page keeps its look; deleting it removes it. A save that would make a
page hard to read is refused and names the page; should a page become unreadable otherwise, it shows the
installation look until you fix it. Custom CSS is never per page.

## Wallpapers and schedules

**Settings → Visual → Wallpapers and schedules** keeps a library of pictures and changes the background by
itself. Add JPEG, PNG or WebP files (up to 2 MB each), name and reorder them, and see where each one is used. A
picture that a look, theme, page or schedule shows cannot be deleted. The background you already had is in the
library. The Theme Studio can pick from it too.

A schedule is an ordered list of rules; **the first rule that applies wins**. There is one for the installation and,
if you want, one per page. A page without its own schedule keeps its own picture if it has one, and otherwise
follows the installation.

| Rule         | Applies                                                                                               |
| ------------ | ----------------------------------------------------------------------------------------------------- |
| Always       | at any time                                                                                           |
| Time of day  | from the start time until just before the end time, on the weekdays you choose; it may cross midnight |
| Day or night | by the daylight hours you set, or by a current weather reading that says whether it is day            |
| Season       | meteorological seasons (starting 1 March, June, September, December), in your hemisphere              |
| Weather      | clear, cloudy, fog, rain, snow or thunderstorm                                                        |

A rule can rotate through up to 10 pictures, changing every 5 minutes at the fastest. When no rule applies, the
schedule shows the fallback picture you chose, or the background of the look. The editor says which rule wins now,
why and when the next change is expected.

- **Time:** rules follow the clock of the device that shows them, or one fixed time zone, including daylight saving.
  Time windows last at least 5 minutes.
- **Weather:** Homora makes no new request and asks for no location. It uses what a weather widget already fetched
  in the last hour, so keep that widget on a page you have open. Without a fresh reading, weather rules are skipped.
  Readings are not kept across a server restart.
- **Readability:** each picture, including the fallback, is checked over the look when you save. If a later color
  change makes a picture unreadable, or it fails to load, the next one that works is shown. Very dark or very light
  pictures can stay unreadable even at the strongest dimming: the editor says which one before you save.
- Rules are evaluated in the browser while the screen is visible, and caught up at once after sleep. There is no
  animation between pictures. TV mode dimming stays separate.

Schedules and pictures are part of the database backup, not of configuration export or theme files.

## Icon library

**Settings → Visual → Icon library** keeps your own icons on the server. Upload PNG, JPEG, WebP or SVG files, one or
many, or a ZIP pack. The same library opens from the icon search of a card (**Upload and manage icons**), and uploaded
icons appear there under **Your icons**.

- Before anything is added you see each file: new, the same picture as an icon you have (kept once), a name already in
  use (rename it to add it) or refused, with the reason. Only what you choose is added, all at once or not at all.
- Limits: 100 icons and 6 MB per upload, 512 KB per file (200 KB for SVG), 500 icons in the library.
- Every picture is stored as a static image of at most 256 pixels without metadata. An SVG is drawn once into an image
  and the file is discarded; one with scripts, animation, embedded content or references to anything outside itself is
  refused. Animated images, encrypted entries, links, paths that leave the pack and archives inside a ZIP are refused.
- **Replace** shows which cards use the icon. A new picture changes all of them; to change only one, pick it and save a
  copy. **Remove** asks what those cards show instead: another icon of yours or their initial.

Uploaded icons are not sent to the phone or watch, which show the card's initial. Configuration export names them by
the content of the picture: importing where the same picture is in the library links it again, and otherwise the import
warns and the card shows its initial. Upload the icons first when moving between installations.

## The look shared by all devices

Under **Look for all devices**:

- **Accent color:** choose Ember, Moss, Sky, Rose, Violet or Slate, or a **Custom** color. It drives buttons, focus rings
  and active items.
- **Page background:** Flat, Dusk, Ember glow, Forest, Ocean or Sand light. Colors only; nothing is loaded from other
  sites.
- **Advanced:** card **translucency** and blur, and an optional **background image**.
- A preview shows a card before you save, and **Reset to default** restores the original look.

**Readability is enforced.** Homora refuses to save a combination that would be hard to read: in both themes, text must
reach 4.5:1 contrast on the card and the page (every gradient stop) and the accent 3:1 on the card. The status
colors (online, degraded, offline, maintenance) must reach 4.5:1 on cards and 3:1 on the page.

### Background image

- JPEG, PNG or WebP up to 2 MB. Animated images are rejected.
- The server removes metadata, applies the EXIF rotation, resizes to at most 1920 px and stores a WebP next to the
  database (`<database>.background`), and computes the minimum dimming that keeps text readable.
- `bun run backup` includes it; see [Import, export and backup](import-export-backup.md). Phones cannot upload or edit it.
- It also appears in the [wallpaper library](#wallpapers-and-schedules).

## Custom CSS

**Custom CSS** adds your own stylesheet (up to 20 KB), validated in the browser and on the server and served from Homora.
To keep the interface safe and private these are rejected: `@import`, any address with a scheme or starting with `//`,
script-like features (`expression`, `behavior`, `-moz-binding`, `javascript:`), `<`, control characters and unbalanced
braces.

### Safe mode

If a stylesheet makes the interface unusable, turn it off **without losing the text**:

- Open any page with `?safe=1`, for example `http://localhost:8080/?safe=1`, **or**
- run `bun run css:reset` on the server. With Docker Compose: `docker compose exec backend bun scripts/css-reset.mjs`.

## Pages and the home layout

Create, rename, reorder and delete pages in **Settings → Pages** (up to 12, unique names); keys `1` to `9`
switch between them. Layout, descriptions and the uptime period are in **Account → Preferences**, saved in this browser.

![Home and pages settings](../screenshots/settings-home.png)

## Top bar and shortcuts

**Account → Preferences** also holds:

- **Keyboard shortcuts:** turn single-key shortcuts on or off (`Ctrl/⌘ K` always works).
- **Command palette:** optionally add "Search the web" (off by default; only the text you type is sent).
- **Top bar:** the date, the time and CPU, memory and disk usage from a Proxmox connection.

## Search for any setting

The **Search settings** box at the top of Settings finds a setting by name, including the ones on **Account → Preferences**.

# ADR 0057: Personalization is server data drawn from local files

Status: accepted.

Theme Studio, a theme catalog, per-page looks, scheduled wallpapers, an icon library and two dense
service layouts (issues #502 to #507) widen what one installation can look like without widening
what it depends on.

- **The look stays one shared setting.** The installation's own look, the theme in use, the pages
  that differ and the schedules are server data. A page stores only the fields it changes, over the
  installation default or a saved theme. Layouts, favorites and table columns stay in the browser.
- **Writes are explicit and atomic.** Editors keep a draft and send `POST /api/appearance/changes`
  with the revision they started from; one request is one transaction, and a stale revision is
  refused without losing the draft.
- **Readability is checked by the server** over every combination a change would show. Only what the
  change touches is judged, so a look an older release accepted is not blocked until it is edited.
- **Only local files.** Pictures and icons are decoded and re-encoded into `<database>.assets/`,
  SVG is rasterized once and discarded, and nothing is loaded from another site. Theme files carry
  appearance only, and their CSS never runs without an explicit review.
- **Schedules run in the screen that shows them.** No server job repaints anything. Weather rules use
  only what a weather widget already fetched; the appearance makes no outbound request and stores no
  location.
- **High-density layouts are presentations of the same cards.** The status grid and the flat table
  add no API request and no saved data on the server. TV Mode and the native apps keep their own
  layouts.

Considered and left out: a marketplace or remote theme sources, free color editing of every token,
server-rendered themes, page duplication, and new weather requests made for the appearance.

Consequences: full backup now has a directory to copy besides the database, a downgrade needs the
backup taken before the upgrade, and schedules are not part of configuration export.

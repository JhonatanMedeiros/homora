# ADR 0086: Choosing the information a widget shows

**Status:** Accepted.

## Context

A widget showed everything it read. A card with a Frigate, Proxmox or Omada widget could grow long
with values its owner did not care about, and there was no way to leave any of them out. Homora has
widgets from three places: integrations, local modules and the Summary.

## Decision

- Every widget definition declares `fields`, the information a person can hide, as `{ id, label }`.
  The property is required, so a new widget has to decide, and an empty list is a valid answer.
  Manifest integrations derive theirs from `display.stats[].field`; code integrations declare
  `widgetFields`. Every value of an integration presentation names a `field`.
- Only **hidden** ids are stored, as `hiddenFields`. Storing the visible ones would hide any value a
  later version adds, until each person found and checked it. With hidden ids, an existing widget
  keeps showing everything and new information appears.
- Card widgets keep `{"hiddenFields": [...]}` in `integration_widgets.public_config`, which already
  existed, so there is no migration. Page and Summary widgets keep `hiddenFields` in
  `page_widgets.config`. `defineWidget` handles the key around `parseConfig` and `portableConfig`,
  so no widget's parser changes.
- Unknown ids are dropped on read, so configurations written by a different version still load. Ids
  are never renamed or reused.
- Errors, unavailable states, stale-data warnings and truncation notices are not fields
  (`notice` in integrations). Hiding them would make a partial reading look complete.
- A widget from a connection keeps at least one value in the interface, because it has no other
  content.
- Filtering happens where the widget is drawn. Collection, caching, the API of connection data and
  MCP are unchanged.

## Consequences

- Hiding a value is a matter of presentation, not of access: the browser still receives it. It must
  not be used to keep information from someone who can open the dashboard.
- An integration's requests to the service stay the same when its values are hidden.
- Versions before this one reject a page widget configuration that has `hiddenFields`: after a
  downgrade it shows as invalid until it is saved again, and an export of a local widget that hides
  something is refused on import. Widgets that hide nothing are stored and exported as before.
- Card widget exports did not carry widget configuration and still do not.
- The phone and watch apps keep their own display and are not affected.

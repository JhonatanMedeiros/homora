# ADR 0067: A reviewed copy to share (F06)

**Status:** Implemented with the owner's choices (December 2026 audit, F06).

## Context

Export (`GET /api/config/export`) is a private copy: addresses are copied exactly as stored, including query strings
and fragments, and the user guide tells people to review the file before sharing. Credentials, connections and ids
are already excluded.

## Proposal

A distinct **Share a reviewed copy** flow, separate from the private export, that shows before download: the fields
that may carry local data (addresses, widget and connection names, free text such as notes, runbooks, inventory),
per-field choices (keep, remove, replace with a marker), and a preview of exactly what is stripped and which links
lose function (for example an address whose query was removed). The original configuration is untouched; nothing
leaves the machine. It states plainly that it does not detect arbitrary secrets in free text.

## Decisions

1. **What counts as private in a URL:** sign-in details, query string and fragment are always removed; the host and
   port of private or local addresses of any scheme (`postgres://`, `redis://`, `tcp://`, a host written without scheme; private
   ranges, `100.64.0.0/10`, `0.0.0.0`, `.lan`/`.local`/`.home.arpa`/`.internal`/`.localdomain` and names without a dot) are replaced by `local-host.invalid` only when chosen, because that breaks the link.
2. **A parameter of the existing export:** `GET /api/config/export?share=true` (plus `hideHosts`, `removeText`, `omit`)
   keeps the format and version, so a shared file imports like any other. `GET /api/config/export/share-review` takes the
   same query and runs the same builder (`buildConfigurationDocument` then `shareableCopy`), so the review is of the file
   that downloads. Runbooks and inventory are never read for a shared copy.

## Data model / security

No migration. Preview and download share one function (no divergence). Tests use inert markers only.

## Tests

Strip rules per field, preview equals download, original data unchanged, identification of broken links, import of the
shared file works, both languages.

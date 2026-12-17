# ADR 0037: A separate contract package for the device apps

**Status:** Accepted

## Context

The server and the apps of [ADR 0034](0034-device-apps.md) are updated on different schedules: an installation may run
an older or a newer Homora than the app on a phone or a watch. The first apps copied the answer types, so nothing failed
when the copies drifted apart. The status now grows with what the apps will show.

## Decision

- **`@homora/device-contract` defines what travels.** Route paths, answer types, the validation an app applies, the
  pairing code and JSON examples. It has no dependencies. Queries, business rules such as deciding degraded state,
  authentication, text and interface stay out.
- **Not an entry of `@homora/shared`.** That package is the contract between the server and the web, which are released
  together, and it brings validation, widget and integration dependencies. The apps need none of them and should rebuild
  only when their own contract changes. Types both use, such as availability, are defined in the contract and
  re-exported, so there is one definition.
- **Fields are only added while the version is 1.** A new app reads an older server by treating later fields as absent;
  an installed app ignores fields it does not know. A new value in an existing field breaks installed apps, so degraded
  state is a separate field and not a fourth status. `features` names what a server offers beyond the first contract, so
  an app can tell an older server apart from an empty value.
- **The watch keeps a Kotlin reading of it.** Generating Kotlin is not worth a build step for a contract this small. The
  server, phone and watch tests read the same JSON examples, including one frozen from Homora 0.8.
- **Bounded answer.** The watch reads at most 1 MB. Above 900,000 bytes the server leaves out extra links, then icons,
  then card addresses, and keeps every service.

## Amendment: a partial list is declared (2026-12-17)

An installation of several thousand services can still exceed the limit after the extra links, icons and addresses are
gone (about 4,500 cards in a synthetic test), and a device that refuses the answer shows nothing. The server now keeps
the start of the list, which is the services needing attention first, and sets the optional `servicesTruncated: true`.
The `summary` keeps counting every service, so a partial list is never presented as complete. The size is measured with
the flag included, in bytes and not characters. The field is optional and added to version 1, so installed apps ignore
it; the phone and the watch show "Showing N of M". This replaces "keeps every service" above.

Not verified: the watch change (Kotlin) was neither compiled nor run, and neither device was tried with a real server
that large. A way to read the rest in pages is not built.

## Consequences

- The phone build compiles the contract package first.
- Removing or changing a field needs a new version and a period in which the server answers both.
- New read routes are listed in the contract before the server opens them without a web session.

# @homora/device-contract

What travels between Homora and the phone and watch apps: route paths, answer types, the validation an app applies,
the pairing code and JSON [examples](fixtures/README.md). It has no dependencies and holds no queries, business rules,
authentication or interface. See [ADR 0037](../../docs/decisions/0037-device-contract.md).

The watch is written in Kotlin and keeps its own reading of the contract, tested with the same examples.

Fields are only added while the version is 1. A new value in an existing field breaks installed apps.

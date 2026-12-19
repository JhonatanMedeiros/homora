# 0069: Opt-in error reports to PostHog

Status: accepted (2026-12-19)

## Context

Failures in other people's installations are invisible to the project. Homora is self-hosted and local, and error text in a homelab routinely names hosts, addresses and services.

## Decision

- Reports are off until a signed-in person turns them on. `DO_NOT_TRACK`, `HOMORA_TELEMETRY_DISABLED` and `CI` override the choice.
- Only the backend talks to PostHog. The interface hands errors to its own server, so there is one consent check and no third-party code in the browser.
- The event is built from an allowlist and posted to the capture API. No SDK: there is no dependency to add, and nothing is collected by default that would need filtering out.
- Error messages are not sent. Pattern-based scrubbing cannot recognise a host or service name.
- The official images carry the project token, set from a repository variable at build time. Forks and local builds have none. The token only allows sending events, but it can be read from a published image.

## Consequences

- Without messages some reports take more work to understand.
- Stack traces of the built interface are minified until source maps are uploaded, which is not done yet.
- Errors that background jobs catch and only log are not reported.
- Product usage analytics are out of scope and need their own decision.

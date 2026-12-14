# ADR 0054: Operational memory and runbooks

Status: accepted ([issue #499](https://github.com/JhonatanMedeiros/homora/issues/499)).

Homora keeps what a person learned from incidents and the procedures to follow. It must work without an AI agent,
Proxmox or a discovery agent, and it must never act on infrastructure.

- **Records outlive their sources.** A solution copies the incident facts it needs. A monitor is referenced by a random
  `uid` that is removed with it, so a later monitor with the same row id or name is not taken for the old one.
- **Similarity is a list of facts, not a score shown to people.** Candidates share the monitor, or the same kind of
  failure on a shared host or dependency. The host is the card's "runs on" link, else the checked host name. Host and
  dependencies are captured when an incident opens; older incidents have neither. No text or vector search is involved.
- **Runbooks are immutable revisions; runs pin one.** Writes check a version. Markdown is rendered without raw HTML or
  remote embeds. Nothing is executable.
- **Agent access is one opt-in scope for reading everything** (`knowledge:read`) and one for proposing runbooks
  (`knowledge:propose`). Per-record switches would suggest a protection that review of free text cannot give. Only a
  person grants these scopes, no profile includes them, and approval is never automatic. Incident details keep requiring
  `incidents:read`.
- **Portability is opt-in and definition-only.** Runbooks travel in a configuration file (format version 10) with monitor
  names and addresses; solutions, runs and history travel only in a full backup. Imports never overwrite: a differing
  runbook with the same id or title is skipped, or added as a copy when the person asks.

Consequences: a full-database backup is the only way to move memory between installations; rolling back an upgrade
means restoring the earlier backup with the earlier image.

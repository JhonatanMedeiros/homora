---
description: 'Record what fixed an incident, keep reusable runbooks and find them again when a failure returns.'
---

# Knowledge and runbooks

**Knowledge** keeps what you learned from incidents: what fixed them, and the procedures you want to follow next time.
It works offline and needs no AI agent, Proxmox connection or discovery agent. It is private: it never appears on the
public status page, in notifications or in the logs.

Nothing here runs a command or changes your infrastructure. A runbook is text and a checklist you tick by hand.

![The runbook library](../screenshots/knowledge.png)

## Record a solution

1. Open the incident: use **Knowledge** (or **Past solutions**) on an incident row, in the service details or in
   **Alerts**. **Back** returns you to where you were.
2. Once the incident is resolved, choose **Record solution**.
3. Choose a cause and write the solution. Diagnosis and prevention are optional. Markdown works; raw HTML and remote
   images are not shown.

A recovery does not prove that a fix worked, so record what you actually did and observed. Do not paste passwords,
tokens or keys: text that clearly looks like a credential is refused, but that check cannot find every secret.

**Knowledge → Memory** lists the recorded solutions, with search and filters by monitor, cause and period, and the
resolved incidents that still have none.

A solution stays when its incident or monitor is removed, marked **Source removed**. A new monitor with the same name is
never mistaken for the old one.

## See what happened before

On an incident, **Similar past incidents** lists up to five earlier documented incidents and the recorded facts they
share with this one:

- the same monitor;
- the same kind of failure or HTTP status;
- the same host (the "runs on" link of the card, or the host name that is checked);
- a shared dependency.

A match is a pointer, not a diagnosis. Incidents that happened before you upgraded to this version recorded no host or
dependency, so they match only by monitor.

## Write and follow runbooks

**Knowledge → Library** holds your runbooks. Each one has a title, purpose, when it applies, instructions and a
checklist, and can be linked to services and probes. Every saved change of the text is a new revision, listed under
**History**. **Copy internal link** gives a `runbook:` link to paste in another runbook.

**Turn into a runbook** on a solution drafts one from the parts you choose. You review it before anything is saved.

On an incident, Homora suggests runbooks linked to that monitor and runbooks that helped on a comparable incident.
**Start checklist** opens a run:

- ticks and notes are saved as you go, so you can leave and **Resume** after a reload or from another device;
- a run keeps the text it started with, even if the runbook changes meanwhile;
- finish it as **Helped**, **Did not help**, **Inconclusive** or **Abandoned**. Finishing does not resolve the incident.

**Archive** hides a runbook from the library and from suggestions and keeps its history. A runbook can be deleted only
when no checklist run and no other runbook refers to it; a finished run can be deleted first.

## Insights and activity

**Insights** covers the last 7, 30 or 90 days, by when incidents recovered: how many resolved incidents have a solution,
failures that happened more than once, checklist runs and their outcomes, the average duration of automatic incidents
with and without a run, and runbooks not revised for 180 days. The duration comparison is a correlation, not a measure
of what a runbook saves.

**Activity** lists checklists in progress and finished, and recently written solutions and runbook revisions.

## Deleting

Deleting a solution removes its text from Knowledge, search and insights. It does not remove copies saved elsewhere:
runbooks drafted from it, exported files, backups and agent proposals. None of these actions changes the incident.

## Share runbooks between installations

Turn on **Include runbooks** when you export the configuration; see
[Import, export and backup](import-export-backup.md#runbooks). Solutions, runs and history move only with a full backup.

## Agents

An agent sees nothing here unless you grant it `knowledge:read`, and can only propose runbooks, which you approve one by
one. See [AI agents and MCP](agents-and-mcp.md#knowledge-and-runbooks).

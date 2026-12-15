# Homora Glossary

- **Service** (card): a shortcut configured on the dashboard, with name, URL, group, and
  display properties. Every card has a monitor, which holds what is checked.
- **Monitor**: what Homora checks (address, check type, interval) and keeps history for. A
  card presents a monitor; a monitor can also exist without a card (see Probe).
- **Probe**: a monitor without a dashboard card, such as the internet connection, a DNS name or
  a TCP port. Managed under Manage > Probes.
- **Integration**: an adapter type that queries an external system, such as
  Jellyfin, Home Assistant, or Proxmox.
- **Connection**: configuration for an integration instance, including address,
  options, and, when required, protected credentials. An integration can have
  multiple connections.
- **Widget**: a record naming a connection to display it on the dashboard. In
  its current state, its query uses data from the associated connection.
- **TV profile**: how one browser presents Homora in TV Mode (screens, timing, incidents and
  privacy). It is stored in that browser only.
- **Proposal**: a service configuration change created by an agent and
  awaiting human review before being applied.
- **Knowledge**: the private area with recorded solutions, runbooks, checklist runs and insights.
- **Solution**: what a person recorded about a resolved incident: cause, diagnosis, solution and prevention.
- **Runbook** (pt-BR **Procedimento**): a written procedure with a checklist, saved as revisions. Homora never executes it.
- **Run**: one pass through a runbook's checklist, pinned to the revision it started with.
- **Inventory** (pt-BR **Inventário**): the private record of physical equipment and parts. Separate from
  services and monitors, which an item may link to.
- **Equipment** and **component**: a standalone item (server, NAS, switch) and a part installed in one (disk, memory).
  A component not installed anywhere is a **spare**.
- **Network context** (pt-BR **Rede**): the scope in which recorded addresses are unique.
- **Diagram**: a hand-drawn view of records and monitors. Its lines state nothing about dependencies or cabling.
- **Status words**: a monitor is **Online** or **Offline** in English and **No ar** or **Fora do ar** in
  pt-BR. The pt-BR interface does not use "online" or "offline" for monitor or node state.

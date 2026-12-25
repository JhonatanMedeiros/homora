# ADR 0082: Network queries for agents

**Status:** Proposed; returning no names at all, and recording each read in the activity history,
need maintainer review. Implemented and tested with synthetic data only.

## Context

An agent asked "is the internet down, and what does it take with it?" has the pieces only on the
screens. The failure impact report is for the signed-in web interface
([ADR 0080](0080-failure-impact.md)), and [ADR 0073](0073-network-observations.md) keeps
identifiers out of MCP. Network names are also the least trustworthy text Homora holds: a client
chooses its hostname, anyone nearby chooses an SSID, and a controller names an access point after
its MAC address until a person renames it.

## Decision

`network:read` is a new scope with three read-only tools in `modules/network-reads`, served by the
existing MCP server, so authentication, revocation, scoped listing and compact mode are those of
[ADR 0014](0014-mcp-agent-proposal-boundaries.md) and
[ADR 0058](0058-token-scoped-tool-listing.md). There is no write tool and no proposal.

| Tool                       | Answers                                                                                 |
| -------------------------- | --------------------------------------------------------------------------------------- |
| `get_network_availability` | Connectivity references as the phone reads them; how current each source's readings are |
| `get_network_trends`       | Answered and failed reference checks, and interface bytes, over 24h, 7d, 30d or 90d     |
| `get_network_impact`       | The impact report for what fails now or for one incident                                |

- **No text from the network or from records.** Answers hold codes, enumerations, numbers, times and
  references. A monitor is a `monitorId` and a record an `assetRef`, so its name comes from the tool
  whose own scope lists it. An interface is a number and whether it is WAN. Nothing has to be
  cleaned, because nothing free-form is read into an answer.
- **A record registered as a network device gets no reference**, as in the inventory tools
  ([ADR 0074](0074-network-devices.md)): it names somebody's phone or laptop.
- **No client data.** No client, client count, client traffic or client event is returned, even as a
  total: in a small home a count says who is in. Access points are only counted.
- **Opt-in.** Existing tokens do not gain the scope, no ready-made profile includes it, and an agent
  cannot grant it through a proposal.
- **Bounds.** 20 sources; 8 traffic series and at most 45 points a series; for impact, 5 causes,
  15 affected or unexplained entries and 20 pieces of evidence of each sort. What is left out is
  said.
- **Nothing is collected or probed.** The tools read what is stored. Speed-test history is read from
  its service on demand and is therefore not offered.
- **Each read the scope allowed is recorded** in the activity history with the agent and the tool, as
  REST reads are: successful when a report was returned, failed when the incident does not exist or
  the read broke, so that trying identifiers one by one shows. A refused call is not recorded. Other
  MCP reads are not recorded; these are because they say when a household was offline.

## Consequences

An agent with `network:read` alone learns that monitors fail and how they depend on each other, not
what they are. Trends of connectivity use the hourly roll-ups and the reference marks as they are
now, so a probe marked today is read as a reference for its whole history. A source connection
identifier is the one `list_integrations` names. No real network or MCP client was used to validate
this.

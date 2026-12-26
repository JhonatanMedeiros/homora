# ADR 0083: House plan and estimated Wi-Fi signal

**Status:** Accepted. Implemented and tested with synthetic data only; nothing has been compared
with measurements taken in a real building.

## Context

A person placing access points wants to see which rooms are likely to be covered. Homora already
records locations, equipment and, with consented collection, the signal of some wireless clients
([ADR 0056](0056-physical-inventory.md), [ADR 0074](0074-network-devices.md),
[ADR 0075](0075-network-client-collection.md)). It has no geometry. A floor plan is also a new and
sensitive thing to store.

## Decision

- **A drawing of rectangles, floor by floor.** **Network → House** holds up to 8 floors. A room is a
  rectangle in metres on a 0.5 m grid; rooms may touch and may not overlap. The wall two rooms share
  is masonry unless said to be concrete or open. An access point is a position, on a 0.25 m grid,
  for one equipment record; a record stands on one floor. Limits, all checked by the server: 8
  floors, and per floor 40 rooms, 200 stated walls and 16 access points, in 40 by 40 m.
- **One document, one version.** The plan is read and written whole. A write names the version it
  was read at and is refused with a conflict if somebody else saved since, so the second writer does
  not erase the first. The editor reuses the undo, redo and save behaviour of inventory diagrams.
- **It refers to records and changes none.** A room may name a location; an access point names a
  record. Both keep their own life:

  | What happens                      | On the plan                                                             |
  | --------------------------------- | ----------------------------------------------------------------------- |
  | The location is renamed           | The room takes the new name                                             |
  | The location is removed           | The room stays, without a location, under the name it had at removal    |
  | The record is archived            | The access point stays, marked, and is not counted; restoring counts it |
  | The record is retired, in repair  | Same as archived                                                        |
  | The record is planned             | Counted, so a place can be tried before buying                          |
  | The record is not answering       | Stays, marked, and is not counted                                       |
  | The record is permanently deleted | The access point leaves the plan; the deletion preview names the floor  |

  "Not answering" is what **Network → Devices** shows as offline. Removing a location writes its
  name into its rooms in the same transaction and does not move the plan's version. A save that
  names a location or record removed in the meantime is not refused: the room is saved without a
  location, under the name kept at removal rather than an earlier one the draft may hold, and the
  access point is left out.

- **No separate permission.** The plan is read and edited under the same signed-in session as the
  inventory. Homora has no read-only account, so there is no read-only editor: the signal view is
  the view that changes nothing.

## The estimate

It is computed in the browser by a pure function in `@homora/shared` and always presented as an
estimate, never as a measurement. For each sample point of a room:

```text
level = transmit power − path loss(distance) − loss of every wall the straight line crosses
```

and the strongest access point of that floor wins. **Floors are independent**: nothing is computed
through a slab or a stairwell, and the screen says so.

- **Path loss** is the IEEE 802.11ax TGax residential model without its floor term and without its
  fixed 5 dB per wall, since walls are counted individually here:
  `40.05 + 20 log10(f/2.4) + 20 log10(min(d, 5)) + (d > 5 ? 35 log10(d/5) : 0)` dB, with `d` in
  metres (at least 1) and `f` 2.4 or 5.2 GHz. The formula is quoted as equation 1 in Adame,
  Carrascosa and Bellalta, [arXiv:1812.00667](https://arxiv.org/pdf/1812.00667), which cites the
  TGax channel model document IEEE 802.11-14/0882.
- **Transmit power** is assumed to be 15 dBm for every access point, the value of the
  [MathWorks TGax residential example](https://www.mathworks.com/help/wlan/ug/802-11ax-multinode-system-level-simulation-of-residential-scenario-using-matlab.html).
  Real equipment differs by several dB.
- **Wall losses**, one value per material and band:

  | Material | 2.4 GHz | 5 GHz   | Source                                                                                                                                                                                                                                     |
  | -------- | ------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
  | Masonry  | 4.4 dB  | 14.6 dB | 102 mm dry red brick, 4.43 dB at 2.3 GHz and 14.62 dB at 5.25 GHz: R. Wilson, [Propagation Losses Through Common Building Materials](https://am1.us/wp-content/uploads/Documents/E10589_Propagation_Losses_2_and_5GHz.pdf) (2002), table 3 |
  | Concrete | 14.6 dB | 25.8 dB | Concrete penetration loss of 3GPP TR 38.901, `5 + 4f` dB with `f` in GHz. Taken from papers that quote the table; the specification itself was not read                                                                                    |
  | Open     | 0 dB    | 0 dB    | No wall                                                                                                                                                                                                                                    |

  The outline of a room that no other room touches counts as masonry.

- **Bands** are those of the rest of Network: good above −60 dBm, fair above −70, weak at −70 or
  worse. Weak areas are also hatched, and a table gives each room's average in words.
- **Measurements stay apart.** A current, successful reading of a consented wireless client whose
  record is at the room's location is listed beside the estimate with its band and time. It does not
  calibrate or average into the estimate.
- **Cost.** At most about 6,000 points per floor, 0.25 m apart or coarser in a large plan. A floor at
  the limits (40 rooms, 16 access points) took about 40 ms on a desktop; React defers the work so
  that controls answer first.

It ignores furniture, people, antenna patterns, reflections, doors and windows, channel width and
interference. A real house can differ by tens of dB.

## Portability and removal

- A migration only adds tables. Nothing existing is read or rewritten by it.
- `bun run backup` copies the database, so a backup and its restore keep the plan.
- The portable file carries it inside the inventory section, only when a person asks for the
  inventory and only when there is a floor. Such a file uses format version 17; without a plan the
  version is what it was, and older files import as before. Import adds floors the installation does
  not have and leaves those it has.
- The import report names a floor over the limit as not added. A floor that comes in without an
  access point (already on another floor, not equipment, or without a record) is named with what was
  left out. A plan that breaks a rule of the plan is left out alone, with a warning, and the rest of
  the inventory is imported.

## Privacy

A floor plan shows how a home is laid out, what its rooms are called and where equipment sits, and
the measured readings beside it say that a named device was in a room at a time. That can reveal
habits and, with other data, help somebody who should not be there. So:

- No address, map position or orientation is asked for or stored.
- The routes are for the signed-in web interface only. The plan is not in MCP, the agent API,
  public status, TV mode, widgets, notifications, device routes or logs. The audit says only that the
  house plan changed.
- Readings appear only under the consent that collects them, and only the current one; the plan
  stores none.
- The export option says the file includes the layout of the home.

The plan does not by itself give an address. A portable file or backup holding it, together with the
rest of the inventory, should be treated as sensitive.

## Consequences

- People can compare access point positions before moving hardware, with no integration.
- Rectangles cannot draw every house. Walls at an angle, doors and materials beyond three are left
  out on purpose.
- The model's parameters are fixed. Calibrating them from measurements would be a separate decision.

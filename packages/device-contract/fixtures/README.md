# Contract examples

The server, phone and watch tests read these files, so a change of format that one of them does not follow fails its test.

- `status.json`: the answer of the current server. The server test builds exactly this.
- `service-detail.json`: the detail of one service. The server test builds exactly this.
- `incidents.json`: outages and maintenance. The server test builds exactly this.
- `hosts.json`: hosts and containers needing attention. The server test builds exactly this.
- `status-v0.8.json`: the answer of Homora 0.8. Do not change it: newer apps must keep reading it.

The data is invented.

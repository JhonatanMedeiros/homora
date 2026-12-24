---
description: 'Choose capacity metrics, interpret freshness, alerts, history and disk forecasts.'
---

# Capacity monitoring

Capacity monitoring is optional. Homora works without a host integration or remote agent. Open **Monitoring → Capacity**, choose **Add metric** and select a source and a metric. Collection begins for that selection. The default alert rule (attention 80%, critical 90%) is created with it; clear that option to collect without alerts. The **Capacity** Summary widget shows a compact view on Home. Add it while arranging the Summary if your page does not already have it. New installations and upgrades add the widget where page and global widget limits allow; customized Summary layouts are preserved, so add it to the layout if it is not visible. The Capacity page lists each metric with its usage and state; open one to edit its rule and see history and forecast.

## Sources and meanings

A host inventory integration can supply CPU and memory for online nodes and running guests, and root filesystem usage for online nodes. For the current Proxmox adapter, use `node:NAME` or `guest:qemu:ID` / `guest:lxc:ID` as the resource key. Guest disk usage is not supplied; a node's root filesystem is not a storage pool. The existing adapter clamps its normalized values to their totals. These readings and supported versions still require real-instance validation; mocked fixtures do not establish compatibility.

The optional remote agent can collect CPU, memory and selected filesystem usage without a Docker socket. Create a remote source and token as described in [Docker discovery](docker-discovery.md#remote-docker-agents). Put a JSON file on the agent host, mount it into the agent container and set `HOMORA_AGENT_CAPACITY_FILE` to its path:

```json
{ "version": 1, "mounts": [{ "key": "data", "path": "/mnt/data" }] }
```

Use `HOMORA_AGENT_DOCKER=false` if Docker discovery is not needed. The default cycle is 60 seconds; when capacity is enabled, the interval must be 60–240 seconds and divide 3,600 evenly. Choose the same interval in Homora. Select `host` for CPU or memory and the configured key, such as `data`, for disk. Paths remain on the agent and are not sent to Homora. The agent must be able to read the selected mount; a container sees the filesystems and namespace made available to it, which may not represent the host. CPU is measured between two samples, so the first report has no CPU value. Memory is total minus OS-reported free memory; definitions differ from systems that count reclaimable cache as available. Disk uses blocks available to the agent; reserved blocks may count as used. Avoid combining overlapping mounts or comparing sources whose definitions differ.

## Data and alerts

Set attention and critical percentages, lower recovery boundaries, and durations in minutes, or start from a preset. The form marks a limit that contradicts another and does not save until it is corrected. A breach must remain observed for the configured duration; gaps or invalid readings interrupt the pending duration. Hysteresis requires the recovery boundary and recovery duration before the state improves. Rules can be disabled. Stopping a metric or changing its source ends the old incident with that disposition, not a measured recovery. A capacity incident is separate from service availability and does not affect availability SLA.

A missing metric is **unavailable**; a delayed source becomes **old** and later unavailable. The last valid value and observation time remain visible as context. Missing data does not become zero and cannot recover an incident. A network refresh failure can leave a last view on screen with an explicit warning. Capacity events appear in the notification inbox and configured channels. Channel deliveries are retried from a persistent queue. A receiver can use the webhook event's `capacity.eventId` to deduplicate: a crash after the receiver accepts an event and before Homora records it may cause a duplicate. Optionally link a metric to a service or probe on the metric page. During its maintenance windows, observations continue, capacity transitions are suppressed and pending notifications wait; existing incidents remain open. Suppressed transitions are recorded for review for up to 730 days, with the latest 100 shown. After maintenance, the sustained-duration timer starts again. If the linked monitor is deleted, alerts stay suppressed until the link is reviewed.

## History, retention and forecast

History shows hourly or daily buckets with coverage; the aggregates also retain minimum and maximum. A gap or partial bucket is not a zero. The table gives the same readings without relying on the chart. The configured interval controls sampling. Raw observations are retained for seven days, hourly buckets for 90 days, and daily buckets and closed incidents for 730 days. Cleanup is incremental and only removes raw data after its aggregate is committed. Capacity collection is limited to 500 active series; storage and backups grow with enabled metrics. Keep free disk space and monitor the server's own database.

A disk forecast appears only with at least 14 sufficiently covered daily buckets, a stable total, recent data and a sustained rising trend. It uses a robust trend and a block-bootstrap range, up to a 180-day horizon. Resizes, abrupt resets, gaps, flat or uncertain trends suppress it. The displayed range is an estimate, not a promise or an alert; growth and capacity may change.

## Transfer and devices

A portable JSON/YAML configuration export includes non-secret metric settings and rules, not observations, incidents, credentials, local source IDs or maintenance links. On import, capacity entries wait as disabled drafts. Map each to a compatible source in **Monitoring → Capacity**; the imported rule stays disabled until you review and save it. A full database backup includes history and rules; restore it with the existing backup procedure and encryption key. Older server versions cannot open a database with newer migration history.

A paired phone or watch can receive a bounded capacity summary, including freshness, severity and last observation. Older servers omit it; older apps ignore the added field. The device response contains no source address, token or full history. MCP tools `list_capacity` and `get_capacity_history` require `hosts:read`; `list_capacity_incidents` also requires `incidents:read`. Names supplied by external sources are data, not instructions.

CREATE INDEX `service_incidents_ended_idx` ON `service_incidents` (`ended_at`);--> statement-breakpoint
CREATE INDEX `service_uptime_rollup_hour_idx` ON `service_uptime_rollup` (`hour`);
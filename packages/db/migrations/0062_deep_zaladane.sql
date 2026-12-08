CREATE TABLE `capacity_buckets` (
	`series_id` text NOT NULL,
	`resolution_ms` integer NOT NULL,
	`start_at` integer NOT NULL,
	`count` integer NOT NULL,
	`expected` integer NOT NULL,
	`min` real NOT NULL,
	`max` real NOT NULL,
	`used_sum` real NOT NULL,
	`total_sum` real NOT NULL,
	`min_total` real NOT NULL,
	`max_total` real NOT NULL,
	PRIMARY KEY(`series_id`, `resolution_ms`, `start_at`),
	FOREIGN KEY (`series_id`) REFERENCES `capacity_series`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "capacity_buckets_coverage_check" CHECK("capacity_buckets"."resolution_ms" > 0 AND "capacity_buckets"."count" > 0 AND "capacity_buckets"."expected" >= "capacity_buckets"."count")
);
--> statement-breakpoint
CREATE INDEX `capacity_buckets_time_idx` ON `capacity_buckets` (`resolution_ms`,`start_at`);--> statement-breakpoint
CREATE TABLE `capacity_deliveries` (
	`transition_id` text NOT NULL,
	`channel_id` integer NOT NULL,
	`attempts` integer DEFAULT 0 NOT NULL,
	`next_attempt_at` integer NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	PRIMARY KEY(`transition_id`, `channel_id`),
	FOREIGN KEY (`transition_id`) REFERENCES `capacity_transitions`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`channel_id`) REFERENCES `notification_channels`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "capacity_deliveries_status_check" CHECK("capacity_deliveries"."status" IN ('pending', 'delivered', 'failed', 'cancelled'))
);
--> statement-breakpoint
CREATE INDEX `capacity_deliveries_due_idx` ON `capacity_deliveries` (`status`,`next_attempt_at`);--> statement-breakpoint
CREATE TABLE `capacity_imports` (
	`id` text PRIMARY KEY NOT NULL,
	`payload` text NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `capacity_imports_payload_unique` ON `capacity_imports` (`payload`);--> statement-breakpoint
CREATE TABLE `capacity_incidents` (
	`id` text PRIMARY KEY NOT NULL,
	`series_id` text NOT NULL,
	`rule_revision` integer NOT NULL,
	`severity` text NOT NULL,
	`started_at` integer NOT NULL,
	`ended_at` integer,
	`disposition` text,
	FOREIGN KEY (`series_id`) REFERENCES `capacity_series`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "capacity_incidents_severity_check" CHECK("capacity_incidents"."severity" IN ('attention', 'critical'))
);
--> statement-breakpoint
CREATE INDEX `capacity_incidents_series_time_idx` ON `capacity_incidents` (`series_id`,`started_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `capacity_incidents_one_open_idx` ON `capacity_incidents` (`series_id`) WHERE "capacity_incidents"."ended_at" IS NULL;--> statement-breakpoint
CREATE TABLE `capacity_maintenance_events` (
	`id` text PRIMARY KEY NOT NULL,
	`series_id` text NOT NULL,
	`window_id` integer NOT NULL,
	`observed_at` integer NOT NULL,
	`previous_severity` text NOT NULL,
	`severity` text NOT NULL,
	`value` real NOT NULL,
	FOREIGN KEY (`series_id`) REFERENCES `capacity_series`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `capacity_maintenance_events_time_idx` ON `capacity_maintenance_events` (`series_id`,`observed_at`);--> statement-breakpoint
CREATE TABLE `capacity_rules` (
	`series_id` text PRIMARY KEY NOT NULL,
	`policy` text NOT NULL,
	`state` text NOT NULL,
	`maintenance_state` text,
	`revision` integer DEFAULT 1 NOT NULL,
	`enabled` integer DEFAULT false NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`series_id`) REFERENCES `capacity_series`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `capacity_samples` (
	`series_id` text NOT NULL,
	`observed_at` integer NOT NULL,
	`received_at` integer NOT NULL,
	`used` real NOT NULL,
	`total` real NOT NULL,
	PRIMARY KEY(`series_id`, `observed_at`),
	FOREIGN KEY (`series_id`) REFERENCES `capacity_series`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "capacity_samples_values_check" CHECK("capacity_samples"."used" >= 0 AND "capacity_samples"."total" > 0)
);
--> statement-breakpoint
CREATE INDEX `capacity_samples_time_idx` ON `capacity_samples` (`observed_at`);--> statement-breakpoint
CREATE TABLE `capacity_series` (
	`id` text PRIMARY KEY NOT NULL,
	`source_kind` text NOT NULL,
	`source_id` text NOT NULL,
	`resource_key` text NOT NULL,
	`resource_name` text NOT NULL,
	`metric` text NOT NULL,
	`unit` text NOT NULL,
	`generation` integer NOT NULL,
	`interval_ms` integer NOT NULL,
	`created_at` integer NOT NULL,
	`retired_at` integer,
	`last_attempt_at` integer,
	`last_attempt_status` text,
	`maintenance_service_id` integer,
	`hourly_through` integer,
	`daily_through` integer,
	CONSTRAINT "capacity_series_interval_check" CHECK("capacity_series"."interval_ms" > 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `capacity_series_identity_idx` ON `capacity_series` (`source_kind`,`source_id`,`resource_key`,`metric`,`generation`);--> statement-breakpoint
CREATE TABLE `capacity_transitions` (
	`id` text PRIMARY KEY NOT NULL,
	`incident_id` text NOT NULL,
	`severity` text NOT NULL,
	`observed_at` integer NOT NULL,
	`value` real NOT NULL,
	`threshold` real NOT NULL,
	`previous_severity` text NOT NULL,
	`delivered_at` integer,
	FOREIGN KEY (`incident_id`) REFERENCES `capacity_incidents`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `capacity_transitions_pending_idx` ON `capacity_transitions` (`delivered_at`,`observed_at`);--> statement-breakpoint
CREATE INDEX `capacity_transitions_incident_time_idx` ON `capacity_transitions` (`incident_id`,`observed_at`);
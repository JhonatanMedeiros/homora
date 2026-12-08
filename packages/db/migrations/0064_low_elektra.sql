CREATE TABLE `heartbeat_conditions` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`monitor_id` integer NOT NULL,
	`kind` text NOT NULL,
	`key` text NOT NULL,
	`started_at` integer NOT NULL,
	`occurrence_at` integer,
	`effective_at` integer NOT NULL,
	`cleared_at` integer,
	FOREIGN KEY (`monitor_id`) REFERENCES `heartbeats`(`monitor_id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `heartbeat_condition_key_idx` ON `heartbeat_conditions` (`monitor_id`,`kind`,`key`);--> statement-breakpoint
CREATE INDEX `heartbeat_condition_active_idx` ON `heartbeat_conditions` (`monitor_id`,`cleared_at`);--> statement-breakpoint
CREATE TABLE `heartbeat_episodes` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`monitor_id` integer NOT NULL,
	`incident_id` integer NOT NULL,
	`started_at` integer NOT NULL,
	`ended_at` integer,
	`manually_resolved_at` integer,
	`manually_resolved_by` text,
	FOREIGN KEY (`monitor_id`) REFERENCES `heartbeats`(`monitor_id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`incident_id`) REFERENCES `service_incidents`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `heartbeat_open_episode_idx` ON `heartbeat_episodes` (`monitor_id`) WHERE "heartbeat_episodes"."ended_at" IS NULL;--> statement-breakpoint
CREATE TABLE `heartbeat_event_order` (
	`monitor_id` integer NOT NULL,
	`scope` text NOT NULL,
	`occurred_at` integer NOT NULL,
	`rank` integer NOT NULL,
	PRIMARY KEY(`monitor_id`, `scope`),
	FOREIGN KEY (`monitor_id`) REFERENCES `heartbeats`(`monitor_id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `heartbeat_events` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`monitor_id` integer NOT NULL,
	`event_id` text NOT NULL,
	`fingerprint` text NOT NULL,
	`type` text NOT NULL,
	`run_id` text,
	`message` text,
	`received_at` integer NOT NULL,
	`occurred_at` integer NOT NULL,
	`stale` integer DEFAULT false NOT NULL,
	`during_maintenance` integer DEFAULT false NOT NULL,
	`occurrence_id` integer,
	FOREIGN KEY (`monitor_id`) REFERENCES `heartbeats`(`monitor_id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`occurrence_id`) REFERENCES `heartbeat_occurrences`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `heartbeat_events_idempotency_idx` ON `heartbeat_events` (`monitor_id`,`event_id`);--> statement-breakpoint
CREATE INDEX `heartbeat_events_time_idx` ON `heartbeat_events` (`monitor_id`,`received_at`);--> statement-breakpoint
CREATE TABLE `heartbeat_occurrences` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`monitor_id` integer NOT NULL,
	`generation` integer NOT NULL,
	`scheduled_at` integer NOT NULL,
	`accepts_from` integer NOT NULL,
	`deadline` integer NOT NULL,
	`satisfied_at` integer,
	`expired_at` integer,
	FOREIGN KEY (`monitor_id`) REFERENCES `heartbeats`(`monitor_id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `heartbeat_occurrence_identity_idx` ON `heartbeat_occurrences` (`monitor_id`,`generation`,`scheduled_at`);--> statement-breakpoint
CREATE INDEX `heartbeat_occurrence_deadline_idx` ON `heartbeat_occurrences` (`monitor_id`,`deadline`);--> statement-breakpoint
CREATE TABLE `heartbeat_runs` (
	`monitor_id` integer NOT NULL,
	`run_id` text NOT NULL,
	`started_at` integer NOT NULL,
	`deadline` integer NOT NULL,
	`finished_at` integer,
	`outcome` text,
	PRIMARY KEY(`monitor_id`, `run_id`),
	FOREIGN KEY (`monitor_id`) REFERENCES `heartbeats`(`monitor_id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `heartbeat_runs_deadline_idx` ON `heartbeat_runs` (`monitor_id`,`deadline`);--> statement-breakpoint
CREATE TABLE `heartbeats` (
	`monitor_id` integer PRIMARY KEY NOT NULL,
	`service_id` integer,
	`schedule` text NOT NULL,
	`timezone` text NOT NULL,
	`tolerance_ms` integer NOT NULL,
	`max_runtime_ms` integer,
	`token_hash` text NOT NULL,
	`enabled` integer DEFAULT true NOT NULL,
	`generation` integer DEFAULT 1 NOT NULL,
	`activated_at` integer NOT NULL,
	`next_at` integer NOT NULL,
	`last_scheduled_at` integer,
	`evaluated_at` integer NOT NULL,
	`maintenance_until` integer,
	`maintenance_since` integer,
	FOREIGN KEY (`monitor_id`) REFERENCES `monitors`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`service_id`) REFERENCES `services`(`id`) ON UPDATE no action ON DELETE set null
);

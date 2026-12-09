CREATE TABLE `alert_decisions` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`event` text NOT NULL,
	`event_type` text NOT NULL,
	`severity` text NOT NULL,
	`monitor_id` integer,
	`group_id` integer,
	`rule_id` integer,
	`silence_id` integer,
	`opening_decision_id` integer,
	`outcome` text NOT NULL,
	`resumed_at` integer,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `alert_decisions_created_idx` ON `alert_decisions` (`created_at`,`id`);--> statement-breakpoint
CREATE TABLE `alert_delivery_attempts` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`job_id` integer NOT NULL,
	`attempted_at` integer NOT NULL,
	`result` text NOT NULL,
	`error` text,
	FOREIGN KEY (`job_id`) REFERENCES `alert_delivery_jobs`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `alert_delivery_attempts_job_idx` ON `alert_delivery_attempts` (`job_id`,`id`);--> statement-breakpoint
CREATE TABLE `alert_delivery_jobs` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`channel_id` integer NOT NULL,
	`group_id` integer,
	`follow_up_id` integer,
	`decision_id` integer,
	`event` text NOT NULL,
	`kind` text DEFAULT 'event' NOT NULL,
	`state` text DEFAULT 'pending' NOT NULL,
	`attempts` integer DEFAULT 0 NOT NULL,
	`first_attempt_at` integer,
	`schedule` text,
	`due_at` integer NOT NULL,
	`created_at` integer NOT NULL,
	`lease_token` text,
	`lease_until` integer,
	`finished_at` integer,
	`last_error` text,
	`silenced_by` integer,
	`resumed_at` integer,
	FOREIGN KEY (`group_id`) REFERENCES `alert_groups`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`follow_up_id`) REFERENCES `alert_follow_ups`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`decision_id`) REFERENCES `alert_decisions`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `alert_delivery_jobs_due_idx` ON `alert_delivery_jobs` (`state`,`due_at`);--> statement-breakpoint
CREATE INDEX `alert_delivery_jobs_channel_idx` ON `alert_delivery_jobs` (`channel_id`,`state`,`id`);--> statement-breakpoint
CREATE TABLE `alert_follow_ups` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`decision_id` integer NOT NULL,
	`incident_id` integer,
	`measurement_incident_id` integer,
	`channel_id` integer NOT NULL,
	`step` integer NOT NULL,
	`occurrence` integer NOT NULL,
	`kind` text NOT NULL,
	`deadline_at` integer NOT NULL,
	`next_attempt_at` integer NOT NULL,
	`schedule` text,
	`state` text DEFAULT 'pending' NOT NULL,
	`reason` text,
	FOREIGN KEY (`decision_id`) REFERENCES `alert_decisions`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `alert_follow_ups_identity_idx` ON `alert_follow_ups` (`decision_id`,`step`,`occurrence`,`channel_id`);--> statement-breakpoint
CREATE INDEX `alert_follow_ups_due_idx` ON `alert_follow_ups` (`state`,`next_attempt_at`);--> statement-breakpoint
CREATE INDEX `alert_follow_ups_incident_idx` ON `alert_follow_ups` (`incident_id`,`state`);--> statement-breakpoint
CREATE INDEX `alert_follow_ups_measurement_idx` ON `alert_follow_ups` (`measurement_incident_id`,`state`);--> statement-breakpoint
CREATE TABLE `alert_group_members` (
	`group_id` integer NOT NULL,
	`decision_id` integer NOT NULL,
	`joined_at` integer NOT NULL,
	PRIMARY KEY(`group_id`, `decision_id`),
	FOREIGN KEY (`group_id`) REFERENCES `alert_groups`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`decision_id`) REFERENCES `alert_decisions`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `alert_group_members_decision_idx` ON `alert_group_members` (`decision_id`);--> statement-breakpoint
CREATE TABLE `alert_groups` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`channel_id` integer NOT NULL,
	`rule_id` integer NOT NULL,
	`grouping_key` text NOT NULL,
	`state` text DEFAULT 'open' NOT NULL,
	`first_at` integer NOT NULL,
	`last_at` integer NOT NULL,
	`closes_at` integer NOT NULL,
	`count` integer DEFAULT 1 NOT NULL
);
--> statement-breakpoint
CREATE INDEX `alert_groups_lookup_idx` ON `alert_groups` (`channel_id`,`rule_id`,`grouping_key`,`state`,`closes_at`);--> statement-breakpoint
CREATE TABLE `alert_incident_acknowledgements` (
	`incident_id` integer PRIMARY KEY NOT NULL,
	`actor` text NOT NULL,
	`acknowledged_at` integer NOT NULL,
	FOREIGN KEY (`incident_id`) REFERENCES `service_incidents`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `alert_measurement_acknowledgements` (
	`incident_id` integer PRIMARY KEY NOT NULL,
	`actor` text NOT NULL,
	`acknowledged_at` integer NOT NULL,
	FOREIGN KEY (`incident_id`) REFERENCES `measurement_incidents`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `alert_routing_rules` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`priority` integer NOT NULL,
	`enabled` integer DEFAULT true NOT NULL,
	`selector` text NOT NULL,
	`schedule` text,
	`grouping` text,
	`follow_ups` text,
	`action` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `alert_routing_rules_priority_idx` ON `alert_routing_rules` (`priority`);--> statement-breakpoint
CREATE TABLE `alert_silences` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`selector` text NOT NULL,
	`reason` text NOT NULL,
	`starts_at` integer NOT NULL,
	`ends_at` integer NOT NULL,
	`author` text NOT NULL,
	`cancelled_at` integer,
	`cancelled_by` text
);
--> statement-breakpoint
CREATE INDEX `alert_silences_active_idx` ON `alert_silences` (`starts_at`,`ends_at`);--> statement-breakpoint
CREATE TABLE `alert_source_events` (
	`source_key` text PRIMARY KEY NOT NULL,
	`observed_at` integer NOT NULL
);

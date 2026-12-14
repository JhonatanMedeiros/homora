CREATE TABLE `knowledge_incident_context` (
	`incident_id` integer PRIMARY KEY NOT NULL,
	`host_key` text,
	`dependencies` text DEFAULT '[]' NOT NULL,
	FOREIGN KEY (`incident_id`) REFERENCES `service_incidents`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `knowledge_monitors` (
	`monitor_id` integer PRIMARY KEY NOT NULL,
	`uid` text NOT NULL,
	FOREIGN KEY (`monitor_id`) REFERENCES `monitors`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `knowledge_monitors_uid_unique` ON `knowledge_monitors` (`uid`);--> statement-breakpoint
CREATE TABLE `knowledge_resolution_dependencies` (
	`resolution_id` integer NOT NULL,
	`monitor_uid` text NOT NULL,
	PRIMARY KEY(`resolution_id`, `monitor_uid`),
	FOREIGN KEY (`resolution_id`) REFERENCES `knowledge_resolutions`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `knowledge_resolution_dependencies_uid_idx` ON `knowledge_resolution_dependencies` (`monitor_uid`);--> statement-breakpoint
CREATE TABLE `knowledge_resolutions` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`incident_id` integer,
	`monitor_uid` text NOT NULL,
	`monitor_name` text NOT NULL,
	`origin` text NOT NULL,
	`started_at` integer NOT NULL,
	`ended_at` integer NOT NULL,
	`reason` text NOT NULL,
	`http_status` integer,
	`failure_class` text,
	`host_key` text,
	`cause` text DEFAULT 'unknown' NOT NULL,
	`diagnosis` text DEFAULT '' NOT NULL,
	`solution` text NOT NULL,
	`prevention` text DEFAULT '' NOT NULL,
	`author` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	FOREIGN KEY (`incident_id`) REFERENCES `service_incidents`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "knowledge_resolutions_solution" CHECK(length("knowledge_resolutions"."solution") > 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `knowledge_resolutions_incident_idx` ON `knowledge_resolutions` (`incident_id`);--> statement-breakpoint
CREATE INDEX `knowledge_resolutions_monitor_idx` ON `knowledge_resolutions` (`monitor_uid`,`ended_at`);--> statement-breakpoint
CREATE INDEX `knowledge_resolutions_class_host_idx` ON `knowledge_resolutions` (`failure_class`,`host_key`,`ended_at`);--> statement-breakpoint
CREATE INDEX `knowledge_resolutions_cause_idx` ON `knowledge_resolutions` (`cause`,`ended_at`);--> statement-breakpoint
CREATE INDEX `knowledge_resolutions_ended_idx` ON `knowledge_resolutions` (`ended_at`,`id`);--> statement-breakpoint
CREATE INDEX `knowledge_resolutions_created_idx` ON `knowledge_resolutions` (`created_at`);--> statement-breakpoint
CREATE TABLE `knowledge_run_steps` (
	`run_id` integer NOT NULL,
	`step_id` text NOT NULL,
	`done` integer DEFAULT false NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	`updated_at` integer NOT NULL,
	PRIMARY KEY(`run_id`, `step_id`),
	FOREIGN KEY (`run_id`) REFERENCES `knowledge_runs`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `knowledge_runbook_monitors` (
	`runbook_id` integer NOT NULL,
	`monitor_id` integer NOT NULL,
	PRIMARY KEY(`runbook_id`, `monitor_id`),
	FOREIGN KEY (`runbook_id`) REFERENCES `knowledge_runbooks`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`monitor_id`) REFERENCES `monitors`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `knowledge_runbook_monitors_monitor_idx` ON `knowledge_runbook_monitors` (`monitor_id`);--> statement-breakpoint
CREATE TABLE `knowledge_runbook_revisions` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`runbook_id` integer NOT NULL,
	`revision` integer NOT NULL,
	`title` text NOT NULL,
	`purpose` text DEFAULT '' NOT NULL,
	`applicability` text DEFAULT '' NOT NULL,
	`instructions` text DEFAULT '' NOT NULL,
	`steps` text DEFAULT '[]' NOT NULL,
	`author` text NOT NULL,
	`created_at` integer NOT NULL,
	`source_resolution_id` integer,
	FOREIGN KEY (`runbook_id`) REFERENCES `knowledge_runbooks`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`source_resolution_id`) REFERENCES `knowledge_resolutions`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `knowledge_revisions_number_idx` ON `knowledge_runbook_revisions` (`runbook_id`,`revision`);--> statement-breakpoint
CREATE INDEX `knowledge_revisions_source_idx` ON `knowledge_runbook_revisions` (`source_resolution_id`);--> statement-breakpoint
CREATE INDEX `knowledge_revisions_created_idx` ON `knowledge_runbook_revisions` (`created_at`);--> statement-breakpoint
CREATE TABLE `knowledge_runbooks` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`uid` text NOT NULL,
	`revision` integer DEFAULT 1 NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`archived_at` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `knowledge_runbooks_uid_unique` ON `knowledge_runbooks` (`uid`);--> statement-breakpoint
CREATE INDEX `knowledge_runbooks_updated_idx` ON `knowledge_runbooks` (`archived_at`,`updated_at`);--> statement-breakpoint
CREATE TABLE `knowledge_runs` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`runbook_id` integer NOT NULL,
	`revision` integer NOT NULL,
	`incident_id` integer,
	`start_key` text NOT NULL,
	`started_by` text NOT NULL,
	`started_at` integer NOT NULL,
	`ended_at` integer,
	`result` text,
	`notes` text DEFAULT '' NOT NULL,
	`updated_at` integer NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	FOREIGN KEY (`runbook_id`) REFERENCES `knowledge_runbooks`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`incident_id`) REFERENCES `service_incidents`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "knowledge_runs_result" CHECK("knowledge_runs"."result" IS NULL OR "knowledge_runs"."result" IN ('helped','not-helped','inconclusive','abandoned'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `knowledge_runs_start_key_unique` ON `knowledge_runs` (`start_key`);--> statement-breakpoint
CREATE UNIQUE INDEX `knowledge_runs_active_idx` ON `knowledge_runs` (`runbook_id`,`incident_id`) WHERE "knowledge_runs"."ended_at" IS NULL;--> statement-breakpoint
CREATE INDEX `knowledge_runs_runbook_idx` ON `knowledge_runs` (`runbook_id`,`started_at`);--> statement-breakpoint
CREATE INDEX `knowledge_runs_incident_idx` ON `knowledge_runs` (`incident_id`);--> statement-breakpoint
CREATE INDEX `knowledge_runs_started_idx` ON `knowledge_runs` (`started_at`);
CREATE TABLE `agent_checks` (
	`source_id` text NOT NULL,
	`key` text NOT NULL,
	`name` text NOT NULL,
	`type` text NOT NULL,
	`interval` integer NOT NULL,
	`reported` integer DEFAULT true NOT NULL,
	`reason` text,
	`latency_ms` integer,
	`http_status` integer,
	`cert_expires_at` integer,
	`agent_at` integer,
	`received_at` integer,
	PRIMARY KEY(`source_id`, `key`),
	FOREIGN KEY (`source_id`) REFERENCES `docker_push_sources`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `agent_monitors` (
	`monitor_id` integer PRIMARY KEY NOT NULL,
	`source_id` text NOT NULL,
	`key` text NOT NULL,
	FOREIGN KEY (`monitor_id`) REFERENCES `monitors`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`source_id`) REFERENCES `docker_push_sources`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `agent_monitors_source_key_idx` ON `agent_monitors` (`source_id`,`key`);--> statement-breakpoint
ALTER TABLE `measurement_incidents` ADD `source_id` text;--> statement-breakpoint
ALTER TABLE `docker_push_sources` ADD `checks_received_at` integer;
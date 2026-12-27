CREATE TABLE `network_event_states` (
	`connection_id` integer NOT NULL,
	`subject` text NOT NULL,
	`external_id` text NOT NULL,
	`sighting_id` integer,
	`present` integer NOT NULL,
	`access_point_key` text,
	`access_point_name` text,
	`seen_at` integer NOT NULL,
	`missed_at` integer,
	`presence_event_id` integer,
	`roam_event_id` integer,
	PRIMARY KEY(`connection_id`, `subject`, `external_id`),
	FOREIGN KEY (`connection_id`) REFERENCES `integration_instances`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`sighting_id`) REFERENCES `inventory_device_sightings`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `network_event_states_sighting_idx` ON `network_event_states` (`sighting_id`);--> statement-breakpoint
CREATE INDEX `network_event_states_expiry_idx` ON `network_event_states` (`seen_at`);--> statement-breakpoint
CREATE TABLE `network_events` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`connection_id` integer NOT NULL,
	`sighting_id` integer,
	`kind` text NOT NULL,
	`present` integer NOT NULL,
	`at` integer NOT NULL,
	`since` integer NOT NULL,
	`last_at` integer NOT NULL,
	`changes` integer DEFAULT 1 NOT NULL,
	`from_access_point_key` text,
	`from_access_point_name` text,
	`to_access_point_key` text,
	`to_access_point_name` text,
	FOREIGN KEY (`connection_id`) REFERENCES `integration_instances`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`sighting_id`) REFERENCES `inventory_device_sightings`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `network_events_time_idx` ON `network_events` (`last_at`);--> statement-breakpoint
CREATE INDEX `network_events_sighting_idx` ON `network_events` (`sighting_id`);--> statement-breakpoint
CREATE INDEX `network_events_connection_idx` ON `network_events` (`connection_id`,`last_at`);--> statement-breakpoint
CREATE TABLE `network_source_periods` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`connection_id` integer NOT NULL,
	`generation` integer NOT NULL,
	`start_at` integer NOT NULL,
	`end_at` integer NOT NULL,
	`failure` text,
	`partial` integer DEFAULT false NOT NULL,
	`closed` integer DEFAULT false NOT NULL,
	FOREIGN KEY (`connection_id`) REFERENCES `integration_instances`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `network_source_periods_connection_idx` ON `network_source_periods` (`connection_id`,`end_at`);--> statement-breakpoint
CREATE INDEX `network_source_periods_expiry_idx` ON `network_source_periods` (`end_at`);
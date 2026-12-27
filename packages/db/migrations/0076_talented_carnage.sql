CREATE TABLE `network_client_counters` (
	`sighting_id` integer PRIMARY KEY NOT NULL,
	`observed_at` integer NOT NULL,
	`download_bytes` integer NOT NULL,
	`upload_bytes` integer NOT NULL,
	`connected_seconds` integer,
	FOREIGN KEY (`sighting_id`) REFERENCES `inventory_device_sightings`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `network_client_traffic` (
	`sighting_id` integer NOT NULL,
	`start_at` integer NOT NULL,
	`download_bytes` integer NOT NULL,
	`upload_bytes` integer NOT NULL,
	`covered_ms` integer NOT NULL,
	PRIMARY KEY(`sighting_id`, `start_at`),
	FOREIGN KEY (`sighting_id`) REFERENCES `inventory_device_sightings`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `network_client_traffic_expiry_idx` ON `network_client_traffic` (`start_at`);--> statement-breakpoint
CREATE TABLE `network_traffic_buckets` (
	`connection_id` integer NOT NULL,
	`device` text NOT NULL,
	`resolution` integer NOT NULL,
	`start_at` integer NOT NULL,
	`rx_bytes` integer NOT NULL,
	`tx_bytes` integer NOT NULL,
	`covered_ms` integer NOT NULL,
	PRIMARY KEY(`resolution`, `start_at`, `connection_id`, `device`),
	FOREIGN KEY (`connection_id`) REFERENCES `integration_instances`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `network_traffic_sources` (
	`connection_id` integer PRIMARY KEY NOT NULL,
	`recording` integer DEFAULT false NOT NULL,
	`sample` text,
	`attempted_at` integer,
	`failure` text,
	FOREIGN KEY (`connection_id`) REFERENCES `integration_instances`(`id`) ON UPDATE no action ON DELETE cascade
);

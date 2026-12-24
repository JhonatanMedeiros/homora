CREATE TABLE `inventory_device_sightings` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`connection_id` integer NOT NULL,
	`generation` integer NOT NULL,
	`external_id` text NOT NULL,
	`asset_id` integer,
	`network_id` integer,
	`address` text,
	`address_key` text,
	`mac` text,
	`hostname` text,
	`link_type` text DEFAULT 'unknown' NOT NULL,
	`presence` integer NOT NULL,
	`first_seen_at` integer NOT NULL,
	`last_seen_at` integer NOT NULL,
	`valid_until` integer NOT NULL,
	`ended_at` integer,
	FOREIGN KEY (`connection_id`) REFERENCES `integration_instances`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`asset_id`) REFERENCES `inventory_assets`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`network_id`) REFERENCES `inventory_networks`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `inventory_device_sightings_identity_idx` ON `inventory_device_sightings` (`connection_id`,`external_id`) WHERE "inventory_device_sightings"."ended_at" IS NULL;--> statement-breakpoint
CREATE INDEX `inventory_device_sightings_asset_idx` ON `inventory_device_sightings` (`asset_id`);--> statement-breakpoint
CREATE INDEX `inventory_device_sightings_connection_idx` ON `inventory_device_sightings` (`connection_id`);--> statement-breakpoint
CREATE INDEX `inventory_device_sightings_expiry_idx` ON `inventory_device_sightings` (`ended_at`,`last_seen_at`);--> statement-breakpoint
CREATE TABLE `inventory_device_sources` (
	`connection_id` integer PRIMARY KEY NOT NULL,
	`individual` integer DEFAULT false NOT NULL,
	`generation` integer DEFAULT 1 NOT NULL,
	`consented_at` integer,
	FOREIGN KEY (`connection_id`) REFERENCES `integration_instances`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `inventory_devices` (
	`asset_id` integer PRIMARY KEY NOT NULL,
	`origin` text NOT NULL,
	`icon` text DEFAULT '' NOT NULL,
	`tags` text DEFAULT '[]' NOT NULL,
	`link_type` text DEFAULT 'unknown' NOT NULL,
	`macs` text DEFAULT '[]' NOT NULL,
	`host_id` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`asset_id`) REFERENCES `inventory_assets`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`host_id`) REFERENCES `inventory_assets`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "inventory_devices_origin" CHECK("inventory_devices"."origin" IN ('device','equipment')),
	CONSTRAINT "inventory_devices_link_type" CHECK("inventory_devices"."link_type" IN ('unknown','wired','wifi','virtual')),
	CONSTRAINT "inventory_devices_host" CHECK("inventory_devices"."host_id" IS NULL OR "inventory_devices"."host_id" <> "inventory_devices"."asset_id")
);
--> statement-breakpoint
CREATE INDEX `inventory_devices_host_idx` ON `inventory_devices` (`host_id`);
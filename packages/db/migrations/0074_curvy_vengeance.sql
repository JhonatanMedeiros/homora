ALTER TABLE `inventory_device_sightings` ADD `access_point_key` text;--> statement-breakpoint
ALTER TABLE `inventory_device_sightings` ADD `access_point_name` text;--> statement-breakpoint
ALTER TABLE `inventory_device_sightings` ADD `band` text;--> statement-breakpoint
ALTER TABLE `inventory_device_sightings` ADD `signal_dbm` integer;--> statement-breakpoint
ALTER TABLE `inventory_device_sightings` ADD `signal_percent` integer;--> statement-breakpoint
ALTER TABLE `inventory_device_sources` ADD `collection` text;
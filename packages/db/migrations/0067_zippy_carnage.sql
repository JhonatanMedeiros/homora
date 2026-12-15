CREATE TABLE `inventory_addresses` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`uid` text NOT NULL,
	`network_id` integer NOT NULL,
	`subnet_id` integer NOT NULL,
	`address` text NOT NULL,
	`address_key` text NOT NULL,
	`asset_id` integer,
	`status` text NOT NULL,
	`label` text DEFAULT '' NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	`released_at` integer,
	`version` integer DEFAULT 1 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`network_id`) REFERENCES `inventory_networks`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`subnet_id`) REFERENCES `inventory_subnets`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`asset_id`) REFERENCES `inventory_assets`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "inventory_addresses_status" CHECK("inventory_addresses"."status" IN ('reserved','assigned'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `inventory_addresses_uid_unique` ON `inventory_addresses` (`uid`);--> statement-breakpoint
CREATE UNIQUE INDEX `inventory_addresses_active_idx` ON `inventory_addresses` (`network_id`,`address_key`) WHERE "inventory_addresses"."released_at" IS NULL;--> statement-breakpoint
CREATE INDEX `inventory_addresses_subnet_idx` ON `inventory_addresses` (`subnet_id`,`address_key`);--> statement-breakpoint
CREATE INDEX `inventory_addresses_asset_idx` ON `inventory_addresses` (`asset_id`);--> statement-breakpoint
CREATE TABLE `inventory_assets` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`uid` text NOT NULL,
	`kind` text NOT NULL,
	`category_id` integer NOT NULL,
	`name` text NOT NULL,
	`manufacturer` text DEFAULT '' NOT NULL,
	`model` text DEFAULT '' NOT NULL,
	`serial` text DEFAULT '' NOT NULL,
	`asset_tag` text DEFAULT '' NOT NULL,
	`supplier` text DEFAULT '' NOT NULL,
	`purchase_date` text,
	`amount_minor` integer,
	`currency` text,
	`warranty_until` text,
	`notes` text DEFAULT '' NOT NULL,
	`location_id` integer,
	`location_note` text DEFAULT '' NOT NULL,
	`specs` text DEFAULT '[]' NOT NULL,
	`lifecycle` text DEFAULT 'active' NOT NULL,
	`next_review` text,
	`archived_at` integer,
	`ended_on` text,
	`version` integer DEFAULT 1 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`category_id`) REFERENCES `inventory_categories`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`location_id`) REFERENCES `inventory_locations`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "inventory_assets_kind" CHECK("inventory_assets"."kind" IN ('equipment','component')),
	CONSTRAINT "inventory_assets_lifecycle" CHECK("inventory_assets"."lifecycle" IN ('planned','active','repair','retired')),
	CONSTRAINT "inventory_assets_amount" CHECK("inventory_assets"."amount_minor" IS NULL OR "inventory_assets"."currency" IS NOT NULL)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `inventory_assets_uid_unique` ON `inventory_assets` (`uid`);--> statement-breakpoint
CREATE INDEX `inventory_assets_archived_name_idx` ON `inventory_assets` (`archived_at`,`name`);--> statement-breakpoint
CREATE INDEX `inventory_assets_category_idx` ON `inventory_assets` (`category_id`);--> statement-breakpoint
CREATE INDEX `inventory_assets_location_idx` ON `inventory_assets` (`location_id`);--> statement-breakpoint
CREATE INDEX `inventory_assets_warranty_idx` ON `inventory_assets` (`warranty_until`);--> statement-breakpoint
CREATE INDEX `inventory_assets_review_idx` ON `inventory_assets` (`next_review`);--> statement-breakpoint
CREATE INDEX `inventory_assets_serial_idx` ON `inventory_assets` (`serial`);--> statement-breakpoint
CREATE INDEX `inventory_assets_tag_idx` ON `inventory_assets` (`asset_tag`);--> statement-breakpoint
CREATE TABLE `inventory_categories` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`uid` text NOT NULL,
	`key` text,
	`name` text DEFAULT '' NOT NULL,
	`kind` text NOT NULL,
	`fields` text DEFAULT '[]' NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT "inventory_categories_kind" CHECK("inventory_categories"."kind" IN ('equipment','component'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `inventory_categories_uid_unique` ON `inventory_categories` (`uid`);--> statement-breakpoint
CREATE UNIQUE INDEX `inventory_categories_key_unique` ON `inventory_categories` (`key`);--> statement-breakpoint
CREATE TABLE `inventory_consumption` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`asset_id` integer NOT NULL,
	`effective_from` text NOT NULL,
	`watts_milli` integer,
	`hours_centi` integer,
	`currency` text,
	`note` text DEFAULT '' NOT NULL,
	FOREIGN KEY (`asset_id`) REFERENCES `inventory_assets`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "inventory_consumption_hours" CHECK("inventory_consumption"."hours_centi" IS NULL OR "inventory_consumption"."hours_centi" BETWEEN 0 AND 2400),
	CONSTRAINT "inventory_consumption_watts" CHECK("inventory_consumption"."watts_milli" IS NULL OR "inventory_consumption"."watts_milli" >= 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `inventory_consumption_date_idx` ON `inventory_consumption` (`asset_id`,`effective_from`);--> statement-breakpoint
CREATE TABLE `inventory_diagram_edges` (
	`diagram_id` integer NOT NULL,
	`edge_id` text NOT NULL,
	`from_node` text NOT NULL,
	`to_node` text NOT NULL,
	`label` text DEFAULT '' NOT NULL,
	PRIMARY KEY(`diagram_id`, `edge_id`),
	FOREIGN KEY (`diagram_id`) REFERENCES `inventory_diagrams`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `inventory_diagram_nodes` (
	`diagram_id` integer NOT NULL,
	`node_id` text NOT NULL,
	`kind` text NOT NULL,
	`asset_id` integer,
	`monitor_id` integer,
	`label` text DEFAULT '' NOT NULL,
	`x` integer NOT NULL,
	`y` integer NOT NULL,
	`width` integer NOT NULL,
	`height` integer NOT NULL,
	`position` integer NOT NULL,
	PRIMARY KEY(`diagram_id`, `node_id`),
	FOREIGN KEY (`diagram_id`) REFERENCES `inventory_diagrams`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`asset_id`) REFERENCES `inventory_assets`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`monitor_id`) REFERENCES `monitors`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `inventory_diagram_nodes_asset_idx` ON `inventory_diagram_nodes` (`asset_id`);--> statement-breakpoint
CREATE INDEX `inventory_diagram_nodes_monitor_idx` ON `inventory_diagram_nodes` (`monitor_id`);--> statement-breakpoint
CREATE TABLE `inventory_diagrams` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`uid` text NOT NULL,
	`name` text NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `inventory_diagrams_uid_unique` ON `inventory_diagrams` (`uid`);--> statement-breakpoint
CREATE TABLE `inventory_dismissals` (
	`connection_id` integer NOT NULL,
	`external_id` text NOT NULL,
	`label` text NOT NULL,
	`dismissed_at` integer NOT NULL,
	PRIMARY KEY(`connection_id`, `external_id`),
	FOREIGN KEY (`connection_id`) REFERENCES `integration_instances`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `inventory_installations` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`component_id` integer,
	`component_name` text NOT NULL,
	`host_id` integer,
	`host_name` text NOT NULL,
	`slot` text DEFAULT '' NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	`installed_on` text NOT NULL,
	`removed_on` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`component_id`) REFERENCES `inventory_assets`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`host_id`) REFERENCES `inventory_assets`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `inventory_installations_active_idx` ON `inventory_installations` (`component_id`) WHERE "inventory_installations"."removed_on" IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `inventory_installations_slot_idx` ON `inventory_installations` (`host_id`,`slot`) WHERE "inventory_installations"."removed_on" IS NULL AND "inventory_installations"."slot" <> '';--> statement-breakpoint
CREATE INDEX `inventory_installations_host_idx` ON `inventory_installations` (`host_id`);--> statement-breakpoint
CREATE INDEX `inventory_installations_component_idx` ON `inventory_installations` (`component_id`);--> statement-breakpoint
CREATE TABLE `inventory_locations` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`uid` text NOT NULL,
	`name` text NOT NULL,
	`parent_id` integer,
	`note` text DEFAULT '' NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`parent_id`) REFERENCES `inventory_locations`(`id`) ON UPDATE no action ON DELETE restrict
);
--> statement-breakpoint
CREATE UNIQUE INDEX `inventory_locations_uid_unique` ON `inventory_locations` (`uid`);--> statement-breakpoint
CREATE INDEX `inventory_locations_parent_idx` ON `inventory_locations` (`parent_id`);--> statement-breakpoint
CREATE TABLE `inventory_maintenance` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`asset_id` integer NOT NULL,
	`performed_on` text NOT NULL,
	`summary` text NOT NULL,
	`details` text DEFAULT '' NOT NULL,
	`next_review` text,
	`author` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	FOREIGN KEY (`asset_id`) REFERENCES `inventory_assets`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `inventory_maintenance_asset_idx` ON `inventory_maintenance` (`asset_id`,`performed_on`);--> statement-breakpoint
CREATE TABLE `inventory_maintenance_parts` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`maintenance_id` integer NOT NULL,
	`asset_id` integer,
	`label` text NOT NULL,
	FOREIGN KEY (`maintenance_id`) REFERENCES `inventory_maintenance`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`asset_id`) REFERENCES `inventory_assets`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `inventory_maintenance_parts_record_idx` ON `inventory_maintenance_parts` (`maintenance_id`);--> statement-breakpoint
CREATE INDEX `inventory_maintenance_parts_asset_idx` ON `inventory_maintenance_parts` (`asset_id`);--> statement-breakpoint
CREATE TABLE `inventory_monitor_links` (
	`asset_id` integer NOT NULL,
	`monitor_id` integer NOT NULL,
	`is_primary` integer DEFAULT false NOT NULL,
	PRIMARY KEY(`asset_id`, `monitor_id`),
	FOREIGN KEY (`asset_id`) REFERENCES `inventory_assets`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`monitor_id`) REFERENCES `monitors`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `inventory_monitor_links_primary_idx` ON `inventory_monitor_links` (`asset_id`) WHERE "inventory_monitor_links"."is_primary" = 1;--> statement-breakpoint
CREATE INDEX `inventory_monitor_links_monitor_idx` ON `inventory_monitor_links` (`monitor_id`);--> statement-breakpoint
CREATE TABLE `inventory_networks` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`uid` text NOT NULL,
	`name` text NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `inventory_networks_uid_unique` ON `inventory_networks` (`uid`);--> statement-breakpoint
CREATE UNIQUE INDEX `inventory_networks_name_unique` ON `inventory_networks` (`name`);--> statement-breakpoint
CREATE TABLE `inventory_placements` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`asset_id` integer NOT NULL,
	`rack_id` integer NOT NULL,
	`start_u` integer NOT NULL,
	`height_u` integer NOT NULL,
	`released_at` integer,
	FOREIGN KEY (`asset_id`) REFERENCES `inventory_assets`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`rack_id`) REFERENCES `inventory_racks`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "inventory_placements_units" CHECK("inventory_placements"."start_u" >= 1 AND "inventory_placements"."height_u" >= 1)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `inventory_placements_active_idx` ON `inventory_placements` (`asset_id`) WHERE "inventory_placements"."released_at" IS NULL;--> statement-breakpoint
CREATE INDEX `inventory_placements_rack_idx` ON `inventory_placements` (`rack_id`);--> statement-breakpoint
CREATE TABLE `inventory_racks` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`uid` text NOT NULL,
	`name` text NOT NULL,
	`location_id` integer,
	`height_u` integer NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`location_id`) REFERENCES `inventory_locations`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "inventory_racks_height" CHECK("inventory_racks"."height_u" BETWEEN 1 AND 100)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `inventory_racks_uid_unique` ON `inventory_racks` (`uid`);--> statement-breakpoint
CREATE INDEX `inventory_racks_location_idx` ON `inventory_racks` (`location_id`);--> statement-breakpoint
CREATE TABLE `inventory_readings` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`asset_id` integer NOT NULL,
	`read_on` text NOT NULL,
	`watts_milli` integer NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	FOREIGN KEY (`asset_id`) REFERENCES `inventory_assets`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `inventory_readings_asset_idx` ON `inventory_readings` (`asset_id`,`read_on`);--> statement-breakpoint
CREATE TABLE `inventory_source_links` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`asset_id` integer NOT NULL,
	`provider` text NOT NULL,
	`connection_id` integer NOT NULL,
	`external_id` text NOT NULL,
	`label` text NOT NULL,
	`observed_at` integer NOT NULL,
	`approved_at` integer NOT NULL,
	`stale_at` integer,
	FOREIGN KEY (`asset_id`) REFERENCES `inventory_assets`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`connection_id`) REFERENCES `integration_instances`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `inventory_source_links_identity_idx` ON `inventory_source_links` (`connection_id`,`external_id`);--> statement-breakpoint
CREATE INDEX `inventory_source_links_asset_idx` ON `inventory_source_links` (`asset_id`);--> statement-breakpoint
CREATE TABLE `inventory_subnets` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`uid` text NOT NULL,
	`network_id` integer NOT NULL,
	`vlan_id` integer,
	`name` text NOT NULL,
	`cidr` text NOT NULL,
	`gateway` text,
	`note` text DEFAULT '' NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`network_id`) REFERENCES `inventory_networks`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`vlan_id`) REFERENCES `inventory_vlans`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `inventory_subnets_uid_unique` ON `inventory_subnets` (`uid`);--> statement-breakpoint
CREATE UNIQUE INDEX `inventory_subnets_cidr_idx` ON `inventory_subnets` (`network_id`,`cidr`);--> statement-breakpoint
CREATE INDEX `inventory_subnets_vlan_idx` ON `inventory_subnets` (`vlan_id`);--> statement-breakpoint
CREATE TABLE `inventory_tariffs` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`currency` text NOT NULL,
	`effective_from` text NOT NULL,
	`rate_micro` integer NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	CONSTRAINT "inventory_tariffs_rate" CHECK("inventory_tariffs"."rate_micro" >= 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `inventory_tariffs_date_idx` ON `inventory_tariffs` (`currency`,`effective_from`);--> statement-breakpoint
CREATE TABLE `inventory_vlans` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`uid` text NOT NULL,
	`network_id` integer NOT NULL,
	`tag` integer NOT NULL,
	`name` text NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`network_id`) REFERENCES `inventory_networks`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "inventory_vlans_range" CHECK("inventory_vlans"."tag" BETWEEN 1 AND 4094)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `inventory_vlans_uid_unique` ON `inventory_vlans` (`uid`);--> statement-breakpoint
CREATE UNIQUE INDEX `inventory_vlans_tag_idx` ON `inventory_vlans` (`network_id`,`tag`);
--> statement-breakpoint
INSERT INTO `inventory_categories` (`uid`,`key`,`name`,`kind`,`fields`,`version`,`created_at`,`updated_at`) VALUES
	('category-server','server','','equipment','[{"key":"cpu","label":"","unit":""},{"key":"memory","label":"","unit":"GB"},{"key":"storage","label":"","unit":"TB"}]',1,0,0),
	('category-mini-pc','mini-pc','','equipment','[{"key":"cpu","label":"","unit":""},{"key":"memory","label":"","unit":"GB"},{"key":"storage","label":"","unit":"GB"}]',1,0,0),
	('category-nas','nas','','equipment','[{"key":"bays","label":"","unit":""},{"key":"raid","label":"","unit":""},{"key":"memory","label":"","unit":"GB"}]',1,0,0),
	('category-network','network','','equipment','[{"key":"ports","label":"","unit":""},{"key":"speed","label":"","unit":"Gbit/s"}]',1,0,0),
	('category-ups','ups','','equipment','[{"key":"capacity","label":"","unit":"VA"},{"key":"runtime","label":"","unit":"min"}]',1,0,0),
	('category-disk','disk','','component','[{"key":"capacity","label":"","unit":"TB"},{"key":"interface","label":"","unit":""}]',1,0,0),
	('category-memory','memory','','component','[{"key":"capacity","label":"","unit":"GB"},{"key":"speed","label":"","unit":"MT/s"}]',1,0,0),
	('category-expansion-card','expansion-card','','component','[{"key":"interface","label":"","unit":""},{"key":"ports","label":"","unit":""}]',1,0,0);

CREATE TABLE `inventory_topology_links` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`asset_id` integer NOT NULL,
	`peer_asset_id` integer,
	`subnet_id` integer,
	`vlan_id` integer,
	`connection_id` integer,
	`access_point_key` text,
	`medium` text,
	`label` text DEFAULT '' NOT NULL,
	`created_at` integer NOT NULL,
	`ended_at` integer,
	FOREIGN KEY (`asset_id`) REFERENCES `inventory_assets`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`peer_asset_id`) REFERENCES `inventory_assets`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`subnet_id`) REFERENCES `inventory_subnets`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`vlan_id`) REFERENCES `inventory_vlans`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`connection_id`) REFERENCES `integration_instances`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "inventory_topology_links_target" CHECK(("inventory_topology_links"."peer_asset_id" IS NOT NULL) + ("inventory_topology_links"."subnet_id" IS NOT NULL) + ("inventory_topology_links"."vlan_id" IS NOT NULL) + ("inventory_topology_links"."access_point_key" IS NOT NULL) = 1),
	CONSTRAINT "inventory_topology_links_access_point" CHECK(("inventory_topology_links"."access_point_key" IS NULL) = ("inventory_topology_links"."connection_id" IS NULL)),
	CONSTRAINT "inventory_topology_links_medium" CHECK(("inventory_topology_links"."medium" IS NULL) = ("inventory_topology_links"."peer_asset_id" IS NULL) AND ("inventory_topology_links"."medium" IS NULL OR "inventory_topology_links"."medium" IN ('cable','wireless','virtual','other'))),
	CONSTRAINT "inventory_topology_links_self" CHECK("inventory_topology_links"."peer_asset_id" IS NULL OR "inventory_topology_links"."peer_asset_id" <> "inventory_topology_links"."asset_id"),
	CONSTRAINT "inventory_topology_links_order" CHECK("inventory_topology_links"."ended_at" IS NULL OR "inventory_topology_links"."ended_at" >= "inventory_topology_links"."created_at")
);
--> statement-breakpoint
CREATE UNIQUE INDEX `inventory_topology_links_peer_idx` ON `inventory_topology_links` (`asset_id`,`peer_asset_id`) WHERE "inventory_topology_links"."ended_at" IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `inventory_topology_links_subnet_idx` ON `inventory_topology_links` (`asset_id`,`subnet_id`) WHERE "inventory_topology_links"."ended_at" IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `inventory_topology_links_vlan_idx` ON `inventory_topology_links` (`asset_id`,`vlan_id`) WHERE "inventory_topology_links"."ended_at" IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `inventory_topology_links_access_point_idx` ON `inventory_topology_links` (`connection_id`,`access_point_key`) WHERE "inventory_topology_links"."ended_at" IS NULL;--> statement-breakpoint
CREATE INDEX `inventory_topology_links_asset_idx` ON `inventory_topology_links` (`asset_id`);--> statement-breakpoint
CREATE INDEX `inventory_topology_links_peer_asset_idx` ON `inventory_topology_links` (`peer_asset_id`);
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_inventory_topology_links` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`asset_id` integer NOT NULL,
	`peer_asset_id` integer,
	`subnet_id` integer,
	`vlan_id` integer,
	`connection_id` integer,
	`access_point_key` text,
	`internet` integer DEFAULT false NOT NULL,
	`medium` text,
	`label` text DEFAULT '' NOT NULL,
	`created_at` integer NOT NULL,
	`ended_at` integer,
	FOREIGN KEY (`asset_id`) REFERENCES `inventory_assets`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`peer_asset_id`) REFERENCES `inventory_assets`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`subnet_id`) REFERENCES `inventory_subnets`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`vlan_id`) REFERENCES `inventory_vlans`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`connection_id`) REFERENCES `integration_instances`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "inventory_topology_links_target" CHECK(("__new_inventory_topology_links"."peer_asset_id" IS NOT NULL) + ("__new_inventory_topology_links"."subnet_id" IS NOT NULL) + ("__new_inventory_topology_links"."vlan_id" IS NOT NULL) + ("__new_inventory_topology_links"."access_point_key" IS NOT NULL) + "__new_inventory_topology_links"."internet" = 1),
	CONSTRAINT "inventory_topology_links_access_point" CHECK(("__new_inventory_topology_links"."access_point_key" IS NULL) = ("__new_inventory_topology_links"."connection_id" IS NULL)),
	CONSTRAINT "inventory_topology_links_medium" CHECK(("__new_inventory_topology_links"."medium" IS NULL) = ("__new_inventory_topology_links"."peer_asset_id" IS NULL) AND ("__new_inventory_topology_links"."medium" IS NULL OR "__new_inventory_topology_links"."medium" IN ('cable','wireless','virtual','other'))),
	CONSTRAINT "inventory_topology_links_self" CHECK("__new_inventory_topology_links"."peer_asset_id" IS NULL OR "__new_inventory_topology_links"."peer_asset_id" <> "__new_inventory_topology_links"."asset_id"),
	CONSTRAINT "inventory_topology_links_order" CHECK("__new_inventory_topology_links"."ended_at" IS NULL OR "__new_inventory_topology_links"."ended_at" >= "__new_inventory_topology_links"."created_at")
);
--> statement-breakpoint
INSERT INTO `__new_inventory_topology_links`("id", "asset_id", "peer_asset_id", "subnet_id", "vlan_id", "connection_id", "access_point_key", "medium", "label", "created_at", "ended_at") SELECT "id", "asset_id", "peer_asset_id", "subnet_id", "vlan_id", "connection_id", "access_point_key", "medium", "label", "created_at", "ended_at" FROM `inventory_topology_links`;--> statement-breakpoint
DROP TABLE `inventory_topology_links`;--> statement-breakpoint
ALTER TABLE `__new_inventory_topology_links` RENAME TO `inventory_topology_links`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE UNIQUE INDEX `inventory_topology_links_peer_idx` ON `inventory_topology_links` (`asset_id`,`peer_asset_id`) WHERE "inventory_topology_links"."ended_at" IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `inventory_topology_links_subnet_idx` ON `inventory_topology_links` (`asset_id`,`subnet_id`) WHERE "inventory_topology_links"."ended_at" IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `inventory_topology_links_vlan_idx` ON `inventory_topology_links` (`asset_id`,`vlan_id`) WHERE "inventory_topology_links"."ended_at" IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `inventory_topology_links_access_point_idx` ON `inventory_topology_links` (`connection_id`,`access_point_key`) WHERE "inventory_topology_links"."ended_at" IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `inventory_topology_links_internet_idx` ON `inventory_topology_links` (`asset_id`) WHERE "inventory_topology_links"."internet" = 1 AND "inventory_topology_links"."ended_at" IS NULL;--> statement-breakpoint
CREATE INDEX `inventory_topology_links_asset_idx` ON `inventory_topology_links` (`asset_id`);--> statement-breakpoint
CREATE INDEX `inventory_topology_links_peer_asset_idx` ON `inventory_topology_links` (`peer_asset_id`);
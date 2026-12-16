CREATE TABLE `inventory_stoppages` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`asset_id` integer NOT NULL,
	`stopped_on` text NOT NULL,
	`restored_on` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`asset_id`) REFERENCES `inventory_assets`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "inventory_stoppages_order" CHECK("inventory_stoppages"."restored_on" IS NULL OR "inventory_stoppages"."restored_on" >= "inventory_stoppages"."stopped_on")
);
--> statement-breakpoint
CREATE INDEX `inventory_stoppages_asset_idx` ON `inventory_stoppages` (`asset_id`,`stopped_on`);--> statement-breakpoint
CREATE UNIQUE INDEX `inventory_stoppages_open_idx` ON `inventory_stoppages` (`asset_id`) WHERE "inventory_stoppages"."restored_on" IS NULL;--> statement-breakpoint
INSERT INTO `inventory_stoppages` (`asset_id`, `stopped_on`, `restored_on`, `created_at`)
SELECT `id`, `ended_on`, NULL, `updated_at` FROM `inventory_assets` WHERE `ended_on` IS NOT NULL;

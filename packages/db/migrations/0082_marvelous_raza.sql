CREATE TABLE `inventory_house` (
	`id` integer PRIMARY KEY NOT NULL,
	`version` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT "inventory_house_single" CHECK("inventory_house"."id" = 1)
);
--> statement-breakpoint
CREATE TABLE `inventory_house_access_points` (
	`asset_id` integer PRIMARY KEY NOT NULL,
	`floor_id` integer NOT NULL,
	`x` real NOT NULL,
	`y` real NOT NULL,
	FOREIGN KEY (`asset_id`) REFERENCES `inventory_assets`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`floor_id`) REFERENCES `inventory_house_floors`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `inventory_house_access_points_floor_idx` ON `inventory_house_access_points` (`floor_id`);--> statement-breakpoint
CREATE TABLE `inventory_house_floors` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`uid` text NOT NULL,
	`name` text NOT NULL,
	`position` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `inventory_house_floors_uid_unique` ON `inventory_house_floors` (`uid`);--> statement-breakpoint
CREATE TABLE `inventory_house_rooms` (
	`floor_id` integer NOT NULL,
	`room_id` text NOT NULL,
	`location_id` integer,
	`name` text NOT NULL,
	`x` real NOT NULL,
	`y` real NOT NULL,
	`width` real NOT NULL,
	`height` real NOT NULL,
	`position` integer NOT NULL,
	PRIMARY KEY(`floor_id`, `room_id`),
	FOREIGN KEY (`floor_id`) REFERENCES `inventory_house_floors`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`location_id`) REFERENCES `inventory_locations`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `inventory_house_rooms_location_idx` ON `inventory_house_rooms` (`location_id`);--> statement-breakpoint
CREATE TABLE `inventory_house_walls` (
	`floor_id` integer NOT NULL,
	`room_a` text NOT NULL,
	`room_b` text NOT NULL,
	`material` text NOT NULL,
	PRIMARY KEY(`floor_id`, `room_a`, `room_b`),
	FOREIGN KEY (`floor_id`) REFERENCES `inventory_house_floors`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "inventory_house_walls_material" CHECK("inventory_house_walls"."material" IN ('concrete','open'))
);

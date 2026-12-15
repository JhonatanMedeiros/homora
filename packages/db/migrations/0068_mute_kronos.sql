CREATE TABLE `appearance_assets` (
	`id` text PRIMARY KEY NOT NULL,
	`kind` text NOT NULL,
	`label` text DEFAULT '' NOT NULL,
	`sha256` text NOT NULL,
	`width` integer NOT NULL,
	`height` integer NOT NULL,
	`bytes` integer NOT NULL,
	`original_bytes` integer NOT NULL,
	`average` text NOT NULL,
	`staged` integer DEFAULT false NOT NULL,
	`position` integer,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `page_appearances` (
	`page_id` integer PRIMARY KEY NOT NULL,
	`theme_id` text,
	`overrides` text DEFAULT '{}' NOT NULL,
	`plan` text,
	FOREIGN KEY (`page_id`) REFERENCES `pages`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `themes` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`settings` text NOT NULL,
	`css` text DEFAULT '' NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `themes_name_nocase_idx` ON `themes` ("name" COLLATE NOCASE);
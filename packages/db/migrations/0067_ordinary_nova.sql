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
	`created_at` integer NOT NULL
);

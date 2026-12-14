CREATE TABLE `page_appearances` (
	`page_id` integer PRIMARY KEY NOT NULL,
	`theme_id` text,
	`overrides` text DEFAULT '{}' NOT NULL,
	FOREIGN KEY (`page_id`) REFERENCES `pages`(`id`) ON UPDATE no action ON DELETE cascade
);

ALTER TABLE `monitors` ADD `public_slug` text;--> statement-breakpoint
CREATE UNIQUE INDEX `monitors_public_slug_unique` ON `monitors` (`public_slug`);--> statement-breakpoint
UPDATE monitors SET public_slug = lower(hex(randomblob(16))) WHERE is_public = 1;

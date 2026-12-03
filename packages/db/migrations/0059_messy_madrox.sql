CREATE TABLE `smtp_settings` (
	`id` integer PRIMARY KEY NOT NULL,
	`host` text NOT NULL,
	`port` integer NOT NULL,
	`tls_mode` text NOT NULL,
	`allow_private` integer DEFAULT false NOT NULL,
	`username` text,
	`password` text,
	`from_address` text NOT NULL
);

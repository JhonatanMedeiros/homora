CREATE TABLE `docker_push_state` (
	`source_id` text PRIMARY KEY NOT NULL,
	`payload` text,
	`received_at` integer,
	FOREIGN KEY (`source_id`) REFERENCES `docker_push_sources`(`id`) ON UPDATE no action ON DELETE cascade
);

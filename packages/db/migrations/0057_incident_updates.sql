CREATE TABLE `incident_updates` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`incident_id` integer NOT NULL,
	`phase` text NOT NULL,
	`message` text NOT NULL,
	`is_public` integer DEFAULT false NOT NULL,
	`author` text NOT NULL,
	`created_at` integer NOT NULL,
	`edited_at` integer,
	FOREIGN KEY (`incident_id`) REFERENCES `service_incidents`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "incident_updates_phase" CHECK("incident_updates"."phase" IN ('investigating','identified','monitoring','resolved')),
	CONSTRAINT "incident_updates_message_length" CHECK(length("incident_updates"."message") BETWEEN 1 AND 1000)
);
--> statement-breakpoint
CREATE INDEX `incident_updates_incident_idx` ON `incident_updates` (`incident_id`,`created_at`);--> statement-breakpoint
ALTER TABLE `service_incidents` ADD `origin` text DEFAULT 'automatic' NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `service_incidents_open_manual_idx` ON `service_incidents` (`service_id`) WHERE "service_incidents"."origin" = 'manual' AND "service_incidents"."ended_at" IS NULL;
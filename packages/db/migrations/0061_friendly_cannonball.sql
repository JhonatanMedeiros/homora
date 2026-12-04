CREATE TABLE `agent_auto_approvals` (
	`agent_id` text NOT NULL,
	`category` text NOT NULL,
	`enabled_by` text NOT NULL,
	`created_at` integer NOT NULL,
	PRIMARY KEY(`agent_id`, `category`),
	FOREIGN KEY (`agent_id`) REFERENCES `agent_identities`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "agent_auto_approvals_category_check" CHECK("agent_auto_approvals"."category" IN ('organization','acknowledgement','layout'))
);
--> statement-breakpoint
ALTER TABLE `inbox_notifications` ADD `proposal_id` text;
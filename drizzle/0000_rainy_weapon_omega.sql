CREATE TABLE `events` (
	`calendar` text NOT NULL,
	`id` text NOT NULL,
	`title` text NOT NULL,
	`date` text NOT NULL,
	`time` text DEFAULT '' NOT NULL,
	`details` text DEFAULT '' NOT NULL,
	PRIMARY KEY(`calendar`, `id`)
);
--> statement-breakpoint
CREATE INDEX `events_calendar_idx` ON `events` (`calendar`);
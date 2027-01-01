CREATE TABLE `shared_reports` (
	`token` text PRIMARY KEY NOT NULL,
	`folder` text NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `shared_reports_folder_unique` ON `shared_reports` (`folder`);--> statement-breakpoint
ALTER TABLE `conversions` ADD `starts_at` integer;--> statement-breakpoint
ALTER TABLE `conversions` ADD `outcome` text;--> statement-breakpoint
ALTER TABLE `conversions` ADD `amount` integer;
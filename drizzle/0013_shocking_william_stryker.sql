CREATE TABLE `conversions` (
	`uid` text PRIMARY KEY NOT NULL,
	`slug` text,
	`event_type` text NOT NULL,
	`status` text DEFAULT 'booked' NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `conversions_created_at_idx` ON `conversions` (`created_at`);--> statement-breakpoint
CREATE TABLE `daily_clicks` (
	`day` text NOT NULL,
	`slug` text NOT NULL,
	`country` text NOT NULL,
	`referer` text NOT NULL,
	`clicks` integer NOT NULL,
	PRIMARY KEY(`day`, `slug`, `country`, `referer`)
);

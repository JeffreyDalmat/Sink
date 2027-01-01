CREATE TABLE `utm_templates` (
	`name` text PRIMARY KEY NOT NULL,
	`source` text DEFAULT '' NOT NULL,
	`medium` text DEFAULT '' NOT NULL,
	`campaign` text DEFAULT '' NOT NULL,
	`term` text DEFAULT '' NOT NULL,
	`content` text DEFAULT '' NOT NULL
);

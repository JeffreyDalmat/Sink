ALTER TABLE `links` ADD `folder` text;--> statement-breakpoint
CREATE INDEX `links_folder_idx` ON `links` (`folder`);
ALTER TABLE `list_entries` ADD `favorite` integer DEFAULT false NOT NULL;
--> statement-breakpoint
UPDATE `list_entries` SET `favorite` = 1 WHERE `mal_id` IN (SELECT `value` FROM `users`, json_each(`users`.`favorites`) WHERE `users`.`id` = `list_entries`.`user_id`);

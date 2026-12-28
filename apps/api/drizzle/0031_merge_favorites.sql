UPDATE `users` SET `favorites` = (SELECT json_group_array(json(`value`)) FROM (SELECT `value` FROM json_each(`users`.`favorites`) UNION ALL SELECT `value` FROM json_each(`users`.`favorite_characters`) LIMIT 6)) WHERE `favorite_characters` != '[]';
--> statement-breakpoint
ALTER TABLE `users` DROP COLUMN `favorite_characters`;

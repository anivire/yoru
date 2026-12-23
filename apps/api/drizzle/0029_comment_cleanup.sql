DELETE FROM `comments` WHERE `target_type` = 'event' AND `target_id` NOT IN (SELECT `id` FROM `feed_events`);
--> statement-breakpoint
DELETE FROM `comments` WHERE `target_type` = 'note' AND `target_id` NOT IN (SELECT `id` FROM `anime_notes`);
--> statement-breakpoint
CREATE TRIGGER `feed_events_delete_comments` AFTER DELETE ON `feed_events` BEGIN
  DELETE FROM `comments` WHERE `target_type` = 'event' AND `target_id` = OLD.`id`;
END;
--> statement-breakpoint
CREATE TRIGGER `anime_notes_delete_comments` AFTER DELETE ON `anime_notes` BEGIN
  DELETE FROM `comments` WHERE `target_type` = 'note' AND `target_id` = OLD.`id`;
END;

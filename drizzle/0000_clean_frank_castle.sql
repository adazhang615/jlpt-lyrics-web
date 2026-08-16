CREATE TABLE `song_generation_cache` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`song_title` text NOT NULL,
	`song_title_normalized` text NOT NULL,
	`artist` text NOT NULL,
	`artist_normalized` text NOT NULL,
	`level` text NOT NULL,
	`result_json` text NOT NULL,
	`source` text DEFAULT 'ai' NOT NULL,
	`access_count` integer DEFAULT 0 NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`last_accessed_at` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_song_cache_unique_song_artist_level` ON `song_generation_cache` (`song_title_normalized`,`artist_normalized`,`level`);--> statement-breakpoint
CREATE INDEX `idx_song_cache_title_level` ON `song_generation_cache` (`song_title_normalized`,`level`);--> statement-breakpoint
CREATE INDEX `idx_song_cache_artist` ON `song_generation_cache` (`artist_normalized`);
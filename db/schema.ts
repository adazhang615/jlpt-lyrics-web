import { sql } from "drizzle-orm";
import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const songGenerationCache = sqliteTable(
  "song_generation_cache",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    songTitle: text("song_title").notNull(),
    songTitleNormalized: text("song_title_normalized").notNull(),
    artist: text("artist").notNull(),
    artistNormalized: text("artist_normalized").notNull(),
    level: text("level").notNull(),
    resultJson: text("result_json").notNull(),
    source: text("source").notNull().default("ai"),
    accessCount: integer("access_count").notNull().default(0),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
    updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
    lastAccessedAt: text("last_accessed_at"),
  },
  (table) => [
    uniqueIndex("idx_song_cache_unique_song_artist_level").on(
      table.songTitleNormalized,
      table.artistNormalized,
      table.level,
    ),
    index("idx_song_cache_title_level").on(table.songTitleNormalized, table.level),
    index("idx_song_cache_artist").on(table.artistNormalized),
  ],
);

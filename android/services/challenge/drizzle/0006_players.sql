-- «تحدّي مصحفي»: one player card per device. The name is fixed once chosen (only the picture can change); the country comes from the connection.
CREATE TABLE live_players (pid TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL, avatar TEXT NOT NULL, cc TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL);
--> statement-breakpoint
ALTER TABLE live_daily_runs ADD COLUMN cc TEXT NOT NULL DEFAULT '';

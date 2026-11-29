-- «تحدّي مصحفي» v2: unique numbered names for players who skip the player card, and the daily challenge leaderboard.
CREATE TABLE live_guests (n INTEGER PRIMARY KEY AUTOINCREMENT, pid TEXT NOT NULL UNIQUE, created_at INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE live_daily (day TEXT NOT NULL, pid TEXT NOT NULL, name TEXT NOT NULL, avatar TEXT NOT NULL, correct INTEGER NOT NULL, ms INTEGER NOT NULL, created_at INTEGER NOT NULL, PRIMARY KEY (day, pid));
--> statement-breakpoint
CREATE INDEX live_daily_rank ON live_daily(day, correct, ms);

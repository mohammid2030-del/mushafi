-- «تحدّي اليوم» v2: server-timed daily runs (one per player per day) and per-question answer counts.
CREATE TABLE live_daily_runs (day TEXT NOT NULL, pid TEXT NOT NULL, name TEXT NOT NULL, avatar TEXT NOT NULL, idx INTEGER NOT NULL DEFAULT 0, q_at INTEGER NOT NULL DEFAULT 0, answered INTEGER NOT NULL DEFAULT 0, score INTEGER NOT NULL DEFAULT 0, correct INTEGER NOT NULL DEFAULT 0, ms INTEGER NOT NULL DEFAULT 0, stars INTEGER NOT NULL DEFAULT 0, streak INTEGER NOT NULL DEFAULT 0, answers TEXT NOT NULL DEFAULT '[]', finished INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL, PRIMARY KEY (day, pid));
--> statement-breakpoint
CREATE INDEX live_daily_runs_rank ON live_daily_runs(day, score, ms);
--> statement-breakpoint
CREATE TABLE live_daily_counts (day TEXT NOT NULL, qi INTEGER NOT NULL, opt INTEGER NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, qi, opt));

-- «تحدّي اليوم»: each day's ten questions are stored once, so a question never returns until the whole bank has been used.
CREATE TABLE live_daily_sets (day TEXT PRIMARY KEY NOT NULL, items TEXT NOT NULL, created_at INTEGER NOT NULL);

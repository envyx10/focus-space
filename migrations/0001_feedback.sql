-- Answers to the in-app ideas survey. No account, no IP: only what the person typed.
CREATE TABLE feedback (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  idea TEXT NOT NULL,
  uses TEXT NOT NULL DEFAULT '',
  lang TEXT NOT NULL DEFAULT ''
);

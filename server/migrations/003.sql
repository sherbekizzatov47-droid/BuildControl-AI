CREATE TABLE titan_posts (
  project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  entry_id INTEGER NOT NULL,
  ledger_id INTEGER NOT NULL UNIQUE,
  kind TEXT NOT NULL,
  reference TEXT NOT NULL,
  posted_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (project_id, entry_id),
  UNIQUE (project_id, kind, reference)
);

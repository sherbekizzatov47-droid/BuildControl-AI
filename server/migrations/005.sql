CREATE TABLE project_notification_reads (
 project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
 user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 notification_key TEXT NOT NULL,
 read_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY (project_id,user_id,notification_key)
) WITHOUT ROWID;

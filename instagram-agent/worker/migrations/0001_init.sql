CREATE TABLE IF NOT EXISTS kv (key TEXT PRIMARY KEY, value TEXT NOT NULL);

CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ext_id TEXT NOT NULL UNIQUE,          -- comment id / message mid (dedupe)
  kind TEXT NOT NULL,                   -- comment | dm | story_reply | story_mention
  source TEXT NOT NULL,                 -- webhook | poll | test
  from_id TEXT, from_username TEXT,
  text TEXT,
  media_id TEXT, media_caption TEXT, media_type TEXT, story_url TEXT,
  received_at INTEGER NOT NULL,         -- ms, when the person wrote it
  status TEXT NOT NULL,                 -- thinking | pending | sent | rejected | skipped | failed | expired
  claimed_at INTEGER,
  draft TEXT, private_draft TEXT,
  intent TEXT, confidence REAL, flags TEXT,
  final_text TEXT, sent_at INTEGER, error TEXT,
  is_test INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS ev_status ON events(status, received_at);
CREATE INDEX IF NOT EXISTS ev_recv ON events(received_at);

CREATE TABLE IF NOT EXISTS examples (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL, incoming TEXT NOT NULL, reply TEXT NOT NULL,
  edited INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL
);

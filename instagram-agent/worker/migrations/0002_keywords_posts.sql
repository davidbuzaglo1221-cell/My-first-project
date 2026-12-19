ALTER TABLE events ADD COLUMN dm_id TEXT;            -- IGSID returned by a private reply (to continue the chat)
CREATE INDEX IF NOT EXISTS ev_from ON events(from_id);
CREATE INDEX IF NOT EXISTS ev_dm ON events(dm_id);

CREATE TABLE IF NOT EXISTS posts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL,              -- reel | story
  media_id TEXT NOT NULL,          -- our stored file id
  media_type TEXT NOT NULL,        -- video | image
  caption TEXT,
  scheduled_at INTEGER NOT NULL,
  status TEXT NOT NULL,            -- scheduled | creating | published | failed | canceled
  container_id TEXT, ig_media_id TEXT, permalink TEXT, error TEXT,
  created_at INTEGER NOT NULL, published_at INTEGER
);
CREATE INDEX IF NOT EXISTS posts_due ON posts(status, scheduled_at);

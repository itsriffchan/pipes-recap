-- Minimal source-verified NewPipe schema 9 subset. Synthetic test databases only.
PRAGMA user_version = 9;
CREATE TABLE streams (
  uid INTEGER PRIMARY KEY, service_id INTEGER NOT NULL, url TEXT,
  title TEXT, uploader TEXT, uploader_url TEXT
);
CREATE TABLE stream_history (
  stream_id INTEGER NOT NULL, access_date INTEGER, repeat_count INTEGER,
  PRIMARY KEY (stream_id, access_date)
);

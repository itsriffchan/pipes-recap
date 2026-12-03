-- Synthetic subset of the PipePipe 901/902 stream/history schemas, with
-- permissive title/date/count fields so partial and malformed rows can be tested.
PRAGMA user_version = 902;
CREATE TABLE streams (
  uid INTEGER PRIMARY KEY, service_id INTEGER NOT NULL, url TEXT,
  title TEXT, stream_type TEXT NOT NULL, duration INTEGER NOT NULL,
  uploader TEXT, uploader_url TEXT, thumbnail_url TEXT, view_count INTEGER,
  textual_upload_date TEXT, upload_date INTEGER,
  is_upload_date_approximation INTEGER, is_paid INTEGER NOT NULL
);
CREATE TABLE stream_history (
  stream_id INTEGER NOT NULL, access_date INTEGER, repeat_count INTEGER,
  PRIMARY KEY (stream_id, access_date)
);

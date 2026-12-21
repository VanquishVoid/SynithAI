CREATE TABLE IF NOT EXISTS google_listeners (
  subject varchar(255) PRIMARY KEY,
  user_id integer NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE
);

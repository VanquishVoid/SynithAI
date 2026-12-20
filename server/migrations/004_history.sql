CREATE TABLE listening_history (
  user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  song_id integer NOT NULL REFERENCES songs(id) ON DELETE CASCADE,
  last_played timestamptz NOT NULL DEFAULT now(),
  plays integer NOT NULL DEFAULT 1,
  PRIMARY KEY(user_id, song_id)
);
CREATE INDEX recent_plays ON listening_history(user_id, last_played DESC);
CREATE INDEX audience ON listening_history(song_id);

CREATE TABLE game_data (
  store TEXT NOT NULL,
  key TEXT NOT NULL,
  value TEXT NOT NULL CHECK (json_valid(value)),
  version INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY (store, key)
) WITHOUT ROWID;

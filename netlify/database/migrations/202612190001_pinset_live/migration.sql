CREATE TABLE IF NOT EXISTS pinset_admins (
  email text PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS pinset_presence (
  player_hash text PRIMARY KEY,
  last_seen timestamptz NOT NULL DEFAULT now(),
  game_day integer NOT NULL CHECK (game_day > 0),
  level integer NOT NULL CHECK (level BETWEEN 1 AND 6),
  version text NOT NULL,
  cloud boolean NOT NULL
);
CREATE INDEX IF NOT EXISTS pinset_presence_seen ON pinset_presence (last_seen);
